package com.yijianqinxin.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

/**
 * AI 客户端 —— 对齐 Node 版 src/lib/ai-client.ts 的 chatCompletion：
 * 多供应商 failover（公司 SenseAudio 优先，自有智谱兜底），30s 超时，
 * 带图消息自动切换视觉模型。
 */
@Component
public class AiClient {

    private static final Logger log = LoggerFactory.getLogger(AiClient.class);

    /** 一次对话补全的入参包（消息 + 温度 + maxTokens），提示词构造器统一返回这个 */
    public record ChatCompletion(List<ChatMessage> messages, double temperature, int maxTokens) {}

    /** 单次请求的超时。超时就换下一家，避免上游卡住把整个接口拖死 */
    private static final Duration REQUEST_TIMEOUT = Duration.ofSeconds(30);

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    private final ObjectMapper mapper = new ObjectMapper();

    private final String companyBase;
    private final String companyKey;
    private final String companyModel;
    private final String companyVisionModel;
    /** 新 SenseAudio 网关（token.sensetime.com）默认输出 reasoning，会吃光 max_tokens 导致正文为空 */
    private final boolean companyDisableThinking;

    private final String ownBase;
    private final String ownKey;
    private final String ownModel;
    private final String ownVisionModel;

    public AiClient(
            @Value("${AI_COMPANY_API_BASE:}") String companyBase,
            @Value("${AI_COMPANY_API_KEY:}") String companyKey,
            @Value("${AI_COMPANY_MODEL:}") String companyModel,
            @Value("${AI_COMPANY_VISION_MODEL:}") String companyVisionModel,
            @Value("${AI_API_BASE:}") String ownBase,
            @Value("${AI_API_KEY:}") String ownKey,
            @Value("${AI_MODEL:glm-4-flash}") String ownModel,
            @Value("${AI_VISION_MODEL:glm-4v}") String ownVisionModel,
            @Value("${AI_COMPANY_DISABLE_THINKING:false}") String companyDisableThinking) {
        this.companyBase = trim(companyBase);
        this.companyKey = companyKey == null ? "" : companyKey.trim();
        this.companyModel = blankToNull(companyModel);
        this.companyVisionModel = blankToNull(companyVisionModel);
        this.companyDisableThinking = "true".equalsIgnoreCase(companyDisableThinking == null ? "" : companyDisableThinking.trim());
        this.ownBase = trim(ownBase);
        this.ownKey = ownKey == null ? "" : ownKey.trim();
        this.ownModel = blankToNull(ownModel);
        this.ownVisionModel = blankToNull(ownVisionModel);
    }

    /** 上游 AI 服务错误：携带 status 供服务层翻译成可读提示（对应 AiUpstreamError） */
    public static class AiUpstreamError extends RuntimeException {
        public final int status;

        public AiUpstreamError(int status, String raw) {
            super("AI 请求失败 (" + status + ")");
            this.status = status;
        }

        /** 给人看的说明，按上游错误码映射，未命中给通用文案 */
        public String friendly() {
            if (status == 429) return "AI 服务繁忙，请稍后再试";
            if (status >= 500) return "AI 服务暂时不可用，请稍后再试";
            return "AI 识别失败，请换一张清晰的衣物图片重试";
        }
    }

    /* ── 消息结构 ─────────────────────────────── */

    public static class ChatMessage {
        public final String role;
        /** 纯文本内容（system / assistant） */
        public final String text;
        /** 分段内容（user 带图时用），与 text 二选一非空 */
        public final List<ContentPart> parts;

        private ChatMessage(String role, String text, List<ContentPart> parts) {
            this.role = role;
            this.text = text;
            this.parts = parts;
        }

        public static ChatMessage text(String role, String content) {
            return new ChatMessage(role, content, null);
        }

        public static ChatMessage parts(String role, List<ContentPart> parts) {
            return new ChatMessage(role, null, parts);
        }

        public boolean hasImage() {
            return parts != null && parts.stream().anyMatch(p -> p.imageUrl != null);
        }
    }

    public static class ContentPart {
        public final String text;
        public final String imageUrl;

        private ContentPart(String text, String imageUrl) {
            this.text = text;
            this.imageUrl = imageUrl;
        }

        public static ContentPart text(String t) {
            return new ContentPart(t, null);
        }

        /** detail 固定 'high'，对齐 Node 版所有视觉调用 */
        public static ContentPart image(String url) {
            return new ContentPart(null, url);
        }
    }

    /* ── 对话补全（非流式） ───────────────────── */

    public String chatCompletion(ChatCompletion completion) {
        return chatCompletion(completion.messages(), completion.temperature(), completion.maxTokens(), null);
    }

    public String chatCompletion(List<ChatMessage> messages, double temperature, int maxTokens) {
        return chatCompletion(messages, temperature, maxTokens, null);
    }

    /* ── 流式对话补全（SSE） ───────────────────── */

    /**
     * 流式补全：返回逐段内容（delta）的迭代器。
     * 对齐 Node 版 chatCompletionStream：只在「建立连接」这一步降级换供应商，
     * 一旦开始吐数据就没法换了。
     */
    public java.util.Iterator<String> chatCompletionStream(ChatCompletion completion) {
        List<ChatMessage> messages = completion.messages();

        for (Provider provider : getProviders()) {
            if (provider.model == null) continue;
            try {
                String body = mapper.writeValueAsString(
                        buildRequestBody(provider.model, messages, completion.temperature(), completion.maxTokens(), true, provider.disableThinking));
                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(provider.baseUrl + "/chat/completions"))
                        .header("Content-Type", "application/json")
                        .header("Authorization", "Bearer " + provider.apiKey)
                        .header("Accept", "text/event-stream")
                        .timeout(REQUEST_TIMEOUT)
                        .POST(HttpRequest.BodyPublishers.ofString(body))
                        .build();

                HttpResponse<java.io.InputStream> res = http.send(
                        request, HttpResponse.BodyHandlers.ofInputStream());
                if (res.statusCode() >= 200 && res.statusCode() < 300) {
                    return new SseDeltaIterator(res.body());
                }
                String errBody = new String(res.body().readAllBytes(), StandardCharsets.UTF_8);
                log.warn("[AI] 流式请求失败 provider={} status={} body={}",
                        provider.name, res.statusCode(), errBody.substring(0, Math.min(200, errBody.length())));
            } catch (Exception e) {
                log.warn("[AI] 流式请求异常，尝试下一家 provider={}: {}", provider.name, e.toString());
            }
        }
        throw new AiUpstreamError(503, "所有 AI 供应商均不可用");
    }

    /** SSE 响应流 → delta 内容迭代器（懒解析，pull 型） */
    private class SseDeltaIterator implements java.util.Iterator<String> {
        private final java.io.BufferedReader reader;
        private String nextDelta;
        private boolean closed;

        SseDeltaIterator(java.io.InputStream in) {
            this.reader = new java.io.BufferedReader(
                    new java.io.InputStreamReader(in, StandardCharsets.UTF_8));
        }

        @Override
        public boolean hasNext() {
            if (nextDelta != null) return true;
            if (closed) return false;
            try {
                String line;
                while ((line = reader.readLine()) != null) {
                    line = line.trim();
                    if (line.isEmpty() || !line.startsWith("data: ")) continue;
                    String data = line.substring(6);
                    if ("[DONE]".equals(data)) {
                        close();
                        return false;
                    }
                    try {
                        JsonNode json = mapper.readTree(data);
                        String delta = json.path("choices").path(0).path("delta").path("content").asText(null);
                        if (delta != null && !delta.isEmpty()) {
                            nextDelta = delta;
                            return true;
                        }
                    } catch (Exception ignored) {
                        // 解析失败的行跳过，对齐 Node 版空 catch
                    }
                }
                close();
                return false;
            } catch (Exception e) {
                close();
                return false;
            }
        }

        @Override
        public String next() {
            if (!hasNext()) throw new java.util.NoSuchElementException();
            String d = nextDelta;
            nextDelta = null;
            return d;
        }

        private void close() {
            closed = true;
            try { reader.close(); } catch (Exception ignored) {}
        }
    }

    public String chatCompletion(List<ChatMessage> messages, double temperature, int maxTokens, String modelOverride) {
        boolean needsVision = messages.stream().anyMatch(ChatMessage::hasImage);

        RuntimeException lastError = null;

        for (Provider provider : getProviders()) {
            // 带图的消息只能用视觉模型，纯文本模型会返回「模型不支持图片」
            String model = modelOverride != null ? modelOverride
                    : (needsVision ? provider.visionModel : provider.model);
            if (model == null) continue;

            try {
                String body = mapper.writeValueAsString(buildRequestBody(model, messages, temperature, maxTokens, false, provider.disableThinking));
                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(provider.baseUrl + "/chat/completions"))
                        .header("Content-Type", "application/json")
                        .header("Authorization", "Bearer " + provider.apiKey)
                        .timeout(REQUEST_TIMEOUT)
                        .POST(HttpRequest.BodyPublishers.ofString(body))
                        .build();

                HttpResponse<String> res = http.send(request, HttpResponse.BodyHandlers.ofString());
                if (res.statusCode() < 200 || res.statusCode() >= 300) {
                    log.warn("[AI] 对话请求失败 provider={} status={} model={}", provider.name, res.statusCode(), model);
                    lastError = new AiUpstreamError(res.statusCode(), res.body());
                    continue;
                }

                JsonNode json = mapper.readTree(res.body());
                String content = json.path("choices").path(0).path("message").path("content").asText("");
                content = content.trim();
                if (content.isEmpty()) {
                    log.warn("[AI] 上游返回空内容，尝试下一家 provider={} model={}", provider.name, model);
                    lastError = new AiUpstreamError(502, "empty content");
                    continue;
                }
                return content;
            } catch (AiUpstreamError e) {
                lastError = e;
            } catch (Exception e) {
                // 超时、DNS、连接被拒都算这一家不可用，继续找下一家
                log.warn("[AI] 请求异常，尝试下一家 provider={}: {}", provider.name, String.valueOf(e).substring(0, Math.min(200, String.valueOf(e).length())));
                lastError = new AiUpstreamError(503, String.valueOf(e));
            }
        }

        // 上游错误原文含密钥上下文风险且不便阅读，对外只给一句可读提示
        if (lastError instanceof AiUpstreamError) throw lastError;
        throw new AiUpstreamError(503, String.valueOf(lastError));
    }

    /* ── 请求体组装 ───────────────────────────── */

    private ObjectNode buildRequestBody(String model, List<ChatMessage> messages,
                                        double temperature, int maxTokens, boolean stream,
                                        boolean disableThinking) {
        ObjectNode root = mapper.createObjectNode();
        root.put("model", model);
        ArrayNode msgArray = root.putArray("messages");
        for (ChatMessage m : messages) {
            ObjectNode msg = msgArray.addObject();
            msg.put("role", m.role);
            if (m.parts != null) {
                ArrayNode content = msg.putArray("content");
                for (ContentPart p : m.parts) {
                    ObjectNode part = content.addObject();
                    if (p.imageUrl != null) {
                        part.put("type", "image_url");
                        ObjectNode img = part.putObject("image_url");
                        img.put("url", p.imageUrl);
                        img.put("detail", "high");
                    } else {
                        part.put("type", "text");
                        part.put("text", p.text);
                    }
                }
            } else {
                msg.put("content", m.text);
            }
        }
        root.put("temperature", temperature);
        root.put("max_tokens", maxTokens);
        root.put("stream", stream);
        // 关闭思考过程：新网关默认输出 reasoning，小 max_tokens 下正文会被吃光
        if (disableThinking) {
            ObjectNode thinking = root.putObject("thinking");
            thinking.put("type", "disabled");
        }
        return root;
    }

    /* ── 供应商 ───────────────────────────────── */

    private record Provider(String name, String baseUrl, String apiKey, String model,
                            String visionModel, boolean disableThinking) {}

    /**
     * 供应商列表，按优先级排列：
     * 1. 公司自研模型（SenseAudio）
     * 2. 自有账号（智谱）作为兜底
     * 缺 key 的那组直接跳过，只配一组也能正常工作。
     */
    private List<Provider> getProviders() {
        List<Provider> providers = new ArrayList<>();
        if (!companyBase.isEmpty() && !companyKey.isEmpty()) {
            providers.add(new Provider("company", companyBase, companyKey, companyModel,
                    companyVisionModel, companyDisableThinking));
        }
        if (!ownBase.isEmpty() && !ownKey.isEmpty()) {
            providers.add(new Provider("own", ownBase, ownKey, ownModel, ownVisionModel, false));
        }
        if (providers.isEmpty()) {
            throw new IllegalStateException("未配置任何 AI 服务：需要 AI_COMPANY_API_KEY 或 AI_API_KEY");
        }
        return providers;
    }

    private static String trim(String v) {
        String t = v == null ? "" : v.trim();
        while (t.endsWith("/")) t = t.substring(0, t.length() - 1);
        return t;
    }

    private static String blankToNull(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }
}

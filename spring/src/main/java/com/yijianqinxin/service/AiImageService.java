package com.yijianqinxin.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.yijianqinxin.ai.AiClient;
import com.yijianqinxin.ai.AiClient.AiUpstreamError;
import com.yijianqinxin.ai.AiClient.ContentPart;
import com.yijianqinxin.common.BusinessException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * AI 生图服务 —— 对齐 Node 版 ai-image.service.ts + ai-image-client.ts：
 * 8 个预制模板、参考图先经视觉模型转写、生图（OpenAI 兼容 /images/generations）、
 * base64/URL 双通道下载、上传 OSS 持久化。
 */
@Service
public class AiImageService {

    private static final Logger log = LoggerFactory.getLogger(AiImageService.class);

    /** 模板定义（对齐 Node 版 TEMPLATES） */
    public record ImageTemplate(String id, String name, String desc, String promptTemplate,
                                String size, String category) {}

    private static final List<ImageTemplate> TEMPLATES = List.of(
            new ImageTemplate("outfit-street", "街拍穿搭", "生成时尚街拍风格的穿搭展示图",
                    "时尚街拍风格全身人像摄影，模特穿着这套穿搭：{{product}}。都市街道背景，自然光，真实质感，杂志大片水准，高清，专业时尚摄影，画面干净无文字水印。",
                    "1024x1536", "outfit"),
            new ImageTemplate("outfit-minimal", "极简穿搭", "生成简约干净的穿搭平铺图",
                    "极简风格商品平铺摄影，画面中整齐摆放这套穿搭单品：{{product}}。纯白背景，柔和阴影，高级质感，大量留白，高清，专业商品摄影，画面干净无文字水印。",
                    "1024x1024", "outfit"),
            new ImageTemplate("outfit-flatlay-3d", "立体叠穿平铺", "外套自然微敞嵌入内搭、双鞋立体俯拍的杂志平铺大片",
                    "高级时尚杂志棚拍立体平铺摄影（Editorial Flat-lay Photography），垂直俯拍整套完整穿搭：{{product}}。"
                            + "叠穿细节要求：若同时包含外套与内搭上衣，请让外套自然微敞，内搭真实平铺嵌在外套内部，清晰露出内搭领口、帽檐或下摆层次，而非两件孤立并排；"
                            + "裤装或裙装自然衔接在下方，呈现真实面料垂坠与柔和褶皱；"
                            + "鞋履必须呈完整一双（左右两只）错落摆放，采用立体 3/4 俯拍角度展现鞋面与鞋型，不要只展示孤立单只侧面；"
                            + "背景采用{{backdrop}}，柔和棚拍漫射光，真实自然落地阴影，构图居中留白充足，高定杂志画报质感，高清摄影，画面干净无任何文字和水印。",
                    "1024x1536", "outfit"),
            new ImageTemplate("product-studio", "商品棚拍", "专业影棚风格的商品展示图",
                    "Professional studio product photography of {{product}}, {{color}} color, clean background, perfect lighting, commercial quality, e-commerce style, high detail, 8k resolution",
                    "1024x1024", "product"),
            new ImageTemplate("product-lifestyle", "生活场景", "将商品融入生活场景的展示图",
                    "Lifestyle product photography featuring {{product}}, placed in a {{scene}}, warm and inviting atmosphere, natural lighting, editorial magazine style, high quality, 8k",
                    "1536x1024", "product"),
            new ImageTemplate("scene-outdoor", "户外场景", "户外自然光环境的穿搭展示",
                    "Outdoor fashion photography, model wearing {{product}}, {{scene}} background, golden hour lighting, {{style}} mood, editorial quality, cinematic composition, 8k resolution",
                    "1024x1536", "scene"),
            new ImageTemplate("artistic-watercolor", "水彩艺术", "将穿搭转化为水彩艺术画风",
                    "Watercolor art illustration of {{product}}, {{style}} fashion style, delicate brush strokes, soft pastel colors, artistic fashion illustration, high resolution, elegant composition",
                    "1024x1024", "artistic"),
            new ImageTemplate("artistic-sketch", "时尚手绘", "时装设计师手绘风格的穿搭图",
                    "Fashion design sketch illustration of {{product}}, {{style}} style, elegant line art with light watercolor accents, professional fashion illustration, designer sketchbook style, high detail",
                    "1024x1536", "artistic"),
            new ImageTemplate("free-prompt", "自由创作", "输入自定义提示词，自由生成图片",
                    "{{prompt}}", "1024x1024", "artistic")
    );

    private static final String GARMENT_DESCRIBE_SYSTEM = """
            你是一位资深时尚摄影师。用户会给你若干张真实衣物的照片，请你把它们转写成一段用于 AI 生图的中文提示词。

            要求：
            1. 逐件如实描述：品类、颜色、版型轮廓、面料质感、图案与可见细节（如领型、纽扣、口袋、鞋型）。
            2. 只描述照片里看得到的东西，不要臆造品牌、logo 或照片里没有的颜色。
            3. 输出为一整段连贯的中文句子，把这几件单品组织成一套完整的穿搭描述，而不是逐条罗列。
            4. 不要出现「照片中」「图片里」「如图」这类字眼，也不要写任何解释、标题或编号。
            5. 只输出这段提示词本身，不要有引号包裹。""";

    private static final Pattern VAR_PATTERN = Pattern.compile("\\{\\{(\\w+)\\}\\}");

    private final AiClient aiClient;
    private final UploadService uploadService;
    private final ObjectMapper mapper;

    private final String imageApiBase;
    private final String imageApiKey;
    private final String imageModel;

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public AiImageService(AiClient aiClient, UploadService uploadService, ObjectMapper mapper,
                          @Value("${AI_IMAGE_API_BASE:${AI_API_BASE:}}") String imageApiBase,
                          @Value("${AI_IMAGE_API_KEY:${AI_API_KEY:}}") String imageApiKey,
                          @Value("${AI_IMAGE_MODEL:gpt-image-1}") String imageModel) {
        this.aiClient = aiClient;
        this.uploadService = uploadService;
        this.mapper = mapper;
        this.imageApiBase = trimSlash(imageApiBase);
        this.imageApiKey = imageApiKey == null ? "" : imageApiKey.trim();
        this.imageModel = imageModel;
    }

    public List<ImageTemplate> getTemplates() {
        return TEMPLATES;
    }

    public Optional<ImageTemplate> getTemplate(String id) {
        return TEMPLATES.stream().filter(t -> t.id().equals(id)).findFirst();
    }

    /* ── 模板生图 / 自由生图 ───────────────────── */

    public String generateFromTemplate(String templateId, Map<String, String> variables,
                                        List<String> referenceImages) {
        ImageTemplate template = getTemplate(templateId)
                .orElseThrow(() -> new BusinessException("未找到模板: " + templateId, 400));

        String templateText = template.promptTemplate();

        // 有参考图时，先让视觉模型读图，用真实单品信息替换 {{product}}
        // （必须在 renderTemplate 之前替换，否则占位符已被渲染掉）
        if (referenceImages != null && !referenceImages.isEmpty() && templateText.contains("{{product}}")) {
            String described = describeGarments(referenceImages);
            if (!described.isEmpty()) {
                templateText = templateText.replace("{{product}}", described);
            }
        }

        String prompt = renderTemplate(templateText, variables);

        if (prompt == null || prompt.trim().isEmpty()) {
            throw new BusinessException("生成的提示词为空，请补充变量", 400);
        }

        return generate(prompt, template.size());
    }

    /** 自由提示词生图（对齐 generateFree） */
    public String generateFree(String prompt, String size, List<String> referenceImages) {
        if (prompt == null || prompt.trim().length() < 5) {
            throw new BusinessException("提示词至少需要 5 个字符", 400);
        }

        // 有参考图时把读图结果追加到用户提示词后面，让画面更贴近实物
        String finalPrompt = prompt;
        if (referenceImages != null && !referenceImages.isEmpty()) {
            String described = describeGarments(referenceImages);
            if (!described.isEmpty()) {
                finalPrompt = prompt + "\n\n需要还原的单品：" + described;
            }
        }

        if (finalPrompt.length() > 2000) {
            throw new BusinessException("提示词不能超过 2000 个字符", 400);
        }

        return generate(finalPrompt, size);
    }

    /* ── 内部：读图转写 / 生图 / 持久化 ─────────── */

    /**
     * 让视觉模型把用户真实的衣物照片转写成一段描述。
     * 失败时返回空串，调用方回落到原本的变量文本，不阻断生图。
     */
    private String describeGarments(List<String> imageUrls) {
        List<ContentPart> parts = new ArrayList<>();
        parts.add(ContentPart.text("请把这几张真实衣物照片转写成一段生图提示词。"));
        imageUrls.stream().limit(4).forEach(u -> parts.add(ContentPart.image(u)));

        try {
            String text = aiClient.chatCompletion(new AiClient.ChatCompletion(
                    List.of(
                            AiClient.ChatMessage.text("system", GARMENT_DESCRIBE_SYSTEM),
                            AiClient.ChatMessage.parts("user", parts)
                    ), 0.2, 600));
            // 去掉首尾引号（对齐 Node 版正则）
            return text.replaceAll("^[\"「『]|[\"」』]$", "").trim();
        } catch (Exception e) {
            log.warn("[AiImageService] 参考图识别失败，回落到文本变量: {}", e.getMessage());
            return "";
        }
    }

    /** 调上游生图接口 + 下载/base64 解码 + 上传 OSS */
    private String generate(String prompt, String size) {
        if (imageApiBase.isEmpty() || imageApiKey.isEmpty()) {
            throw new BusinessException("未配置 AI_IMAGE_API_BASE 或 AI_API_KEY 环境变量", 500);
        }
        try {
            log.info("[AiImageService] 开始生图 promptLen={} size={}", prompt.length(), size);

            JsonNode images = generateImage(prompt, size != null ? size : "1024x1024");
            JsonNode first = images.path(0);
            if (first.isMissingNode()) {
                throw new BusinessException("AI 生图未返回有效结果", 503);
            }

            String filename = "ai-gen-" + System.currentTimeMillis() + ".png";
            byte[] bytes;
            String contentType;

            String url = first.path("url").asText(null);
            String b64 = first.path("b64_json").asText(null);
            if (url != null && !url.isEmpty()) {
                log.info("[AiImageService] 下载生成图片: {}", url.substring(0, Math.min(80, url.length())));
                HttpResponse<byte[]> imgRes = http.send(
                        HttpRequest.newBuilder().uri(URI.create(url))
                                .timeout(Duration.ofSeconds(60)).GET().build(),
                        HttpResponse.BodyHandlers.ofByteArray());
                if (imgRes.statusCode() < 200 || imgRes.statusCode() >= 300) {
                    throw new BusinessException("下载生成图片失败 (" + imgRes.statusCode() + ")", 503);
                }
                bytes = imgRes.body();
                contentType = imgRes.headers().firstValue("content-type").orElse("image/png");
            } else if (b64 != null && !b64.isEmpty()) {
                // b64_json 可能为纯 base64 或 data URI
                String pure = b64;
                String mime = "image/png";
                int comma = b64.indexOf(',');
                if (b64.startsWith("data:") && comma > 0) {
                    mime = b64.substring(5, b64.indexOf(';'));
                    pure = b64.substring(comma + 1);
                }
                bytes = Base64.getDecoder().decode(pure);
                contentType = mime;
            } else {
                throw new BusinessException("AI 生图未返回有效 URL 或 base64 数据", 503);
            }

            String persistentUrl = uploadService.upload(bytes, filename, contentType);
            log.info("[AiImageService] 生图上传完成: {}", persistentUrl);
            return persistentUrl;
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("[AiImageService] 生图流程失败: {}", e.getMessage());
            throw new BusinessException("AI 生图失败，请稍后再试", 503);
        }
    }

    /** OpenAI 兼容 /images/generations（对齐 ai-image-client.ts） */
    private JsonNode generateImage(String prompt, String size) throws Exception {
        ObjectNode body = mapper.createObjectNode();
        body.put("model", imageModel);
        body.put("prompt", prompt);
        body.put("size", size);

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(imageApiBase + "/images/generations"))
                .header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + imageApiKey)
                .timeout(Duration.ofSeconds(120))
                .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)))
                .build();

        HttpResponse<String> res = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (res.statusCode() < 200 || res.statusCode() >= 300) {
            log.error("[AI-Image] 生图请求失败 status={} body={}", res.statusCode(),
                    res.body().substring(0, Math.min(300, res.body().length())));
            throw new BusinessException("AI 生图请求失败 (" + res.statusCode() + ")", 503);
        }

        JsonNode json = mapper.readTree(res.body());
        ArrayNode images = mapper.createArrayNode();
        for (JsonNode item : json.path("data")) {
            ObjectNode img = mapper.createObjectNode();
            if (item.hasNonNull("url")) img.put("url", item.get("url").asText());
            if (item.hasNonNull("b64_json")) img.put("b64_json", item.get("b64_json").asText());
            if (img.size() > 0) images.add(img);
        }
        if (images.isEmpty()) {
            throw new BusinessException("AI 生图响应中未返回图片数据", 503);
        }
        return images;
    }

    private static String renderTemplate(String template, Map<String, String> variables) {
        Matcher m = VAR_PATTERN.matcher(template);
        StringBuilder sb = new StringBuilder();
        while (m.find()) {
            String key = m.group(1);
            String val = variables != null ? variables.getOrDefault(key, "") : "";
            m.appendReplacement(sb, Matcher.quoteReplacement(val != null ? val : ""));
        }
        m.appendTail(sb);
        return sb.toString();
    }

    private static String trimSlash(String v) {
        String t = v == null ? "" : v.trim();
        while (t.endsWith("/")) t = t.substring(0, t.length() - 1);
        return t;
    }
}

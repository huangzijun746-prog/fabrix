package com.yijianqinxin.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.yijianqinxin.common.ApiResponse;
import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.security.AuthRequired;
import com.yijianqinxin.service.AiImageService;
import com.yijianqinxin.service.AiService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * AI 控制器 —— 对齐 Node 版 ai.controller.ts 的 3 条路由：
 * POST /polish（SSE 流式润色）、GET /image-templates、POST /generate-image。
 */
@RestController
@RequestMapping("/api/v1/ai")
@AuthRequired
public class AiController {

    private final AiService aiService;
    private final AiImageService aiImageService;
    private final ObjectMapper mapper;

    /** SSE 推流线程（每请求一条，虚拟线程数控制） */
    private final ExecutorService sseExecutor = Executors.newFixedThreadPool(4, r -> {
        Thread t = new Thread(r, "ai-sse");
        t.setDaemon(true);
        return t;
    });

    public AiController(AiService aiService, AiImageService aiImageService, ObjectMapper mapper) {
        this.aiService = aiService;
        this.aiImageService = aiImageService;
        this.mapper = mapper;
    }

    /* ── DTO ───────────────────────────────────── */

    public record PolishRequest(
            @NotBlank @jakarta.validation.constraints.Pattern(regexp =
                    "product_name|product_desc|product_detail|feed_title|feed_desc",
                    message = "scene 必须是 product_name/product_desc/product_detail/feed_title/feed_desc") String scene,
            @NotBlank @Size(min = 1, max = 2000) String text,
            Map<String, String> context) {}

    public record GenerateImageRequest(
            @NotBlank String templateId,
            Map<String, String> variables,
            @jakarta.validation.constraints.Pattern(regexp = "1024x1024|1024x1536|1536x1024",
                    message = "size 必须是 1024x1024 / 1024x1536 / 1536x1024") String size,
            @Size(max = 4) List<@org.hibernate.validator.constraints.URL String> referenceImages) {}

    /* ── SSE 流式润色 ──────────────────────────── */

    /**
     * SSE 流式润色，返回 text/event-stream。
     * 对齐 Node 版：每段输出 data: {"text": "..."}\n\n，最后 data: [DONE]\n\n，
     * 异常时发 data: {"error": "AI 服务异常"}\n\n 再 [DONE]。
     */
    @PostMapping(value = "/polish", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter polish(@Valid @RequestBody PolishRequest body) {
        SseEmitter emitter = new SseEmitter(60_000L);
        sseExecutor.execute(() -> {
            try {
                Iterator<String> stream = aiService.polishStream(
                        body.scene(), body.text(), body.context());
                while (stream.hasNext()) {
                    String delta = stream.next();
                    emitter.send(SseEmitter.event()
                            .data(mapper.writeValueAsString(Map.of("text", delta)), MediaType.TEXT_PLAIN));
                }
                emitter.send(SseEmitter.event().data("[DONE]", MediaType.TEXT_PLAIN));
                emitter.complete();
            } catch (Exception e) {
                try {
                    emitter.send(SseEmitter.event()
                            .data(mapper.writeValueAsString(Map.of("error", "AI 服务异常")), MediaType.TEXT_PLAIN));
                    emitter.send(SseEmitter.event().data("[DONE]", MediaType.TEXT_PLAIN));
                } catch (Exception ignored) {
                }
                emitter.complete();
            }
        });
        return emitter;
    }

    /* ── 生图模板列表 ──────────────────────────── */

    /** 注意：Node 版此接口返回 {code: 0, data}（非 ApiResponse 结构） */
    @GetMapping("/image-templates")
    public Map<String, Object> imageTemplates() {
        List<Map<String, Object>> templates = new ArrayList<>();
        for (AiImageService.ImageTemplate t : aiImageService.getTemplates()) {
            // 提取模板变量名（对齐 Node 版正则去重逻辑）
            Set<String> vars = new LinkedHashSet<>();
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("\\{\\{(\\w+)\\}\\}").matcher(t.promptTemplate());
            while (m.find()) vars.add(m.group(1));
            templates.add(Map.of(
                    "id", t.id(),
                    "name", t.name(),
                    "desc", t.desc(),
                    "size", t.size(),
                    "category", t.category(),
                    "variables", new ArrayList<>(vars)
            ));
        }
        return Map.of("code", 0, "data", templates);
    }

    /* ── 生图 ───────────────────────────────────── */

    /** Node 版此接口返回 {code: 0, data: {url}, message} */
    @PostMapping("/generate-image")
    public Map<String, Object> generateImage(@Valid @RequestBody GenerateImageRequest body) {
        Map<String, String> vars = body.variables() != null ? body.variables() : Map.of();
        String url;
        if ("free-prompt".equals(body.templateId())) {
            url = aiImageService.generateFree(
                    vars.getOrDefault("prompt", ""), body.size(), body.referenceImages());
        } else {
            url = aiImageService.generateFromTemplate(body.templateId(), vars, body.referenceImages());
        }
        return Map.of("code", 0, "data", Map.of("url", url), "message", "图片生成成功");
    }

}

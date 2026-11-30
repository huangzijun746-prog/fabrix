package com.yijianqinxin.service;

import com.yijianqinxin.ai.AiClient;
import com.yijianqinxin.ai.AiClient.AiUpstreamError;
import com.yijianqinxin.ai.AiPolishPrompts;
import com.yijianqinxin.common.BusinessException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.Iterator;
import java.util.Map;

/**
 * AI 润色服务 —— 对齐 Node 版 ai.service.ts。
 */
@Service
public class AiService {

    private static final Logger log = LoggerFactory.getLogger(AiService.class);

    private final AiClient aiClient;

    public AiService(AiClient aiClient) {
        this.aiClient = aiClient;
    }

    public String polish(String scene, String text, Map<String, String> context) {
        validateInput(scene, text);

        AiClient.ChatCompletion completion = AiPolishPrompts.buildPolishMessages(scene, text, context);
        try {
            String result = aiClient.chatCompletion(completion);
            log.info("[AI] 润色完成 [{}]: {}... → {}...",
                    AiPolishPrompts.getSceneLabel(scene),
                    clip(text, 30), clip(result, 30));
            return result;
        } catch (AiUpstreamError e) {
            log.error("[AI] 润色失败 [{}]: {}", AiPolishPrompts.getSceneLabel(scene), e.getMessage());
            throw new BusinessException("AI 服务暂时不可用，请稍后再试", 503);
        }
    }

    /** 流式润色：返回逐段 delta 的迭代器（对齐 polishStream） */
    public Iterator<String> polishStream(String scene, String text, Map<String, String> context) {
        validateInput(scene, text);

        AiClient.ChatCompletion completion = AiPolishPrompts.buildPolishMessages(scene, text, context);
        try {
            log.info("[AI] 开始流式润色 [{}]: {}...",
                    AiPolishPrompts.getSceneLabel(scene), clip(text, 30));
            return aiClient.chatCompletionStream(completion);
        } catch (Exception e) {
            log.error("[AI] 流式润色失败 [{}]: {}", AiPolishPrompts.getSceneLabel(scene), e.getMessage());
            throw new BusinessException("AI 服务暂时不可用，请稍后再试", 503);
        }
    }

    private void validateInput(String scene, String text) {
        if (!AiPolishPrompts.isValidScene(scene)) {
            throw new BusinessException("未知的润色场景: " + scene, 422);
        }
        if (text == null || text.trim().isEmpty()) {
            throw new BusinessException("润色文本不能为空", 400);
        }
        if (text.length() > 2000) {
            throw new BusinessException("文本长度不能超过 2000 字", 400);
        }
    }

    private static String clip(String s, int n) {
        return s.length() > n ? s.substring(0, n) : s;
    }
}

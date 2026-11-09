/**
 * AI 润色服务
 */

import { chatCompletion, chatCompletionStream } from '../lib/ai-client.js';
import { buildPolishMessages, getSceneLabel, type PolishScene } from '../lib/ai-prompts.js';
import { BusinessException } from '../lib/exceptions.js';

export default new class AiService {

    async polish(scene: PolishScene, text: string, context?: Record<string, string>): Promise<string> {
        this.validateInput(scene, text);

        const { messages, temperature, maxTokens } = buildPolishMessages(scene, text, context);

        try {
            const result = await chatCompletion({ messages, temperature, maxTokens });
            console.log(`[AI] 润色完成 [${getSceneLabel(scene)}]: ${text.slice(0, 30)}... → ${result.slice(0, 30)}...`);
            return result;
        } catch (err: any) {
            console.error(`[AI] 润色失败 [${getSceneLabel(scene)}]:`, err.message);
            throw new BusinessException('AI 服务暂时不可用，请稍后再试', 503);
        }
    }

    async polishStream(scene: PolishScene, text: string, context?: Record<string, string>): Promise<ReadableStream<string>> {
        this.validateInput(scene, text);

        const { messages, temperature, maxTokens } = buildPolishMessages(scene, text, context);

        try {
            console.log(`[AI] 开始流式润色 [${getSceneLabel(scene)}]: ${text.slice(0, 30)}...`);
            const stream = await chatCompletionStream({ messages, temperature, maxTokens });
            return stream;
        } catch (err: any) {
            console.error(`[AI] 流式润色失败 [${getSceneLabel(scene)}]:`, err.message);
            throw new BusinessException('AI 服务暂时不可用，请稍后再试', 503);
        }
    }

    private validateInput(scene: string, text: string) {
        if (!text || text.trim().length === 0) {
            throw new BusinessException('润色文本不能为空', 400);
        }
        if (text.length > 2000) {
            throw new BusinessException('文本长度不能超过 2000 字', 400);
        }
    }
};

/**
 * AI 客户端
 */

import { logger } from './logger.js';

export interface TextContentPart {
    type: 'text';
    text: string;
}

export interface ImageContentPart {
    type: 'image_url';
    image_url: { url: string; detail?: 'low' | 'high' | 'auto' };
}

export type ContentPart = TextContentPart | ImageContentPart;

export interface ChatMessage {
    role: 'system' | 'user' | 'assistant';
    content: string | ContentPart[];
}

export interface ChatCompletionOptions {
    messages: ChatMessage[];
    temperature?: number;
    maxTokens?: number;
    /** 覆盖默认模型，例如识图需用视觉模型 */
    model?: string;
}

/** 消息里是否带图片，带图必须走视觉模型 */
export function hasImagePart(messages: ChatMessage[]): boolean {
    return messages.some(
        (m) =>
            Array.isArray(m.content) &&
            m.content.some((p) => p.type === 'image_url'),
    );
}

export async function chatCompletion(options: ChatCompletionOptions): Promise<string> {
    const { messages, temperature = 0.7, maxTokens = 1024 } = options;
    const needsVision = hasImagePart(messages);

    let lastError: unknown = null;

    for (const provider of getProviders()) {
        // 带图的消息只能用视觉模型，纯文本模型会返回「模型不支持图片」
        const model = options.model ?? (needsVision ? provider.visionModel : provider.model);
        if (!model) continue;

        try {
            const res = await fetch(`${provider.baseUrl}/chat/completions`, {
                method: 'POST',
                headers: buildHeaders(provider.apiKey),
                body: JSON.stringify({
                    model,
                    messages,
                    temperature,
                    max_tokens: maxTokens,
                    stream: false,
                }),
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            });

            if (!res.ok) {
                const body = await res.text().catch(() => '');
                logger.error({ provider: provider.name, status: res.status, model, body }, '[AI] 对话请求失败');
                lastError = new AiUpstreamError(res.status, body);
                continue;
            }

            const json = await res.json() as any;
            const content = json.choices?.[0]?.message?.content?.trim() ?? '';
            if (!content) {
                logger.warn({ provider: provider.name, model }, '[AI] 上游返回空内容，尝试下一家');
                lastError = new AiUpstreamError(502, 'empty content');
                continue;
            }
            return content;
        } catch (err) {
            // 超时、DNS、连接被拒都算这一家不可用，继续找下一家
            logger.warn({ provider: provider.name, model, err: String(err).slice(0, 200) }, '[AI] 请求异常，尝试下一家');
            lastError = err;
        }
    }

    // 上游错误原文含密钥上下文风险且不便阅读，对外只给一句可读提示
    if (lastError instanceof AiUpstreamError) throw lastError;
    throw new AiUpstreamError(503, String(lastError ?? 'no provider available'));
}

/** 上游 AI 服务返回非 2xx，携带原始信息供服务层记录日志 */
export class AiUpstreamError extends Error {
    constructor(public status: number, public raw: string) {
        super(`AI 请求失败 (${status})`);
        this.name = 'AiUpstreamError';
    }

    /** 给人看的说明，按上游错误码映射，未命中给通用文案 */
    get friendly(): string {
        if (this.status === 429) return 'AI 服务繁忙，请稍后再试';
        if (this.status >= 500) return 'AI 服务暂时不可用，请稍后再试';
        return 'AI 识别失败，请换一张清晰的衣物图片重试';
    }
}

export async function chatCompletionStream(options: ChatCompletionOptions): Promise<ReadableStream<string>> {
    const { messages, temperature = 0.7, maxTokens = 1024 } = options;

    // 流式只在「建立连接」这一步能降级：一旦开始吐数据就没法换供应商了
    let res: Response | null = null;
    for (const provider of getProviders()) {
        if (!provider.model) continue;
        try {
            const attempt = await fetch(`${provider.baseUrl}/chat/completions`, {
                method: 'POST',
                headers: buildHeaders(provider.apiKey),
                body: JSON.stringify({
                    model: provider.model,
                    messages,
                    temperature,
                    max_tokens: maxTokens,
                    stream: true,
                }),
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            });
            if (attempt.ok) {
                res = attempt;
                break;
            }
            const body = await attempt.text().catch(() => '');
            logger.warn({ provider: provider.name, status: attempt.status, body: body.slice(0, 200) }, '[AI] 流式请求失败，尝试下一家');
        } catch (err) {
            logger.warn({ provider: provider.name, err: String(err).slice(0, 200) }, '[AI] 流式请求异常，尝试下一家');
        }
    }

    if (!res) throw new Error('所有 AI 供应商均不可用');
    if (!res.body) {
        throw new Error('AI 响应体为空');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    return new ReadableStream<string>({
        async pull(controller) {
            while (true) {
                const { done, value } = await reader.read();
                if (done) {
                    controller.close();
                    return;
                }

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() ?? '';

                for (const line of lines) {
                    const trimmed = line.trim();
                    if (!trimmed || !trimmed.startsWith('data: ')) continue;

                    const data = trimmed.slice(6);
                    if (data === '[DONE]') {
                        controller.close();
                        return;
                    }

                    try {
                        const parsed = JSON.parse(data);
                        const delta = parsed.choices?.[0]?.delta?.content;
                        if (delta) {
                            controller.enqueue(delta);
                        }
                    } catch {

                    }
                }
            }
        },
        cancel() {
            reader.cancel();
        },
    });
}

/** 单次请求的超时。超时就换下一家，避免上游卡住把整个接口拖死 */
const REQUEST_TIMEOUT_MS = 30_000;

/**
 * 一家可用的模型供应商。
 * 依次尝试，前一家失败（鉴权、余额、限流、超时、空响应）才用下一家。
 */
interface AiProvider {
    name: string;
    baseUrl: string;
    apiKey: string;
    /** 纯文本任务用的模型 */
    model?: string;
    /** 带图任务用的模型；没配就跳过该供应商的视觉请求 */
    visionModel?: string;
}

/**
 * 供应商列表，按优先级排列：
 * 1. 公司自研模型（SenseAudio）
 * 2. 自有账号（智谱）作为兜底
 *
 * 两组的 base / key / 模型都从环境变量读，缺 key 的那组直接跳过，
 * 因此只配一组也能正常工作。
 */
function getProviders(): AiProvider[] {
    const providers: AiProvider[] = [];
    const trim = (v?: string) => (v ?? '').trim().replace(/\/+$/, '');

    const companyBase = trim(process.env.AI_COMPANY_API_BASE);
    const companyKey = (process.env.AI_COMPANY_API_KEY ?? '').trim();
    if (companyBase && companyKey) {
        providers.push({
            name: 'company',
            baseUrl: companyBase,
            apiKey: companyKey,
            model: process.env.AI_COMPANY_MODEL || undefined,
            visionModel: process.env.AI_COMPANY_VISION_MODEL || undefined,
        });
    }

    const ownBase = trim(process.env.AI_API_BASE);
    const ownKey = (process.env.AI_API_KEY ?? '').trim();
    if (ownBase && ownKey) {
        providers.push({
            name: 'own',
            baseUrl: ownBase,
            apiKey: ownKey,
            model: process.env.AI_MODEL || 'glm-4-flash',
            visionModel: process.env.AI_VISION_MODEL || 'glm-4v',
        });
    }

    if (!providers.length) {
        throw new Error('未配置任何 AI 服务：需要 AI_COMPANY_API_KEY 或 AI_API_KEY');
    }
    return providers;
}

function buildHeaders(apiKey: string): Record<string, string> {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
    };
}

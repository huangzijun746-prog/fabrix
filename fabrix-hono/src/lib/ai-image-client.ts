/**
 * AI 生图客户端（OpenAI 兼容 /images/generations）
 */

import { logger } from './logger.js';

export interface ImageGenerationOptions {
    prompt: string;
    size?: '1024x1024' | '1024x1536' | '1536x1024';
}

export interface GeneratedImage {
    url?: string;
    base64?: string;
    description?: string;
}

export async function generateImage(options: ImageGenerationOptions): Promise<GeneratedImage[]> {
    const { prompt, size } = options;

    const baseUrl = getImageBaseUrl();
    const model = getImageModel();

    logger.info({ model, size, promptLen: prompt.length }, '[AI-Image] 开始生图');

    const res = await fetch(`${baseUrl}/images/generations`, {
        method: 'POST',
        headers: getImageHeaders(),
        body: JSON.stringify({
            model,
            prompt,
            size: size ?? '1024x1024',
        }),
    });

    if (!res.ok) {
        const body = await res.text().catch(() => '');
        logger.error({ status: res.status, body }, '[AI-Image] 生图请求失败');
        throw new Error(`AI 生图请求失败 (${res.status}): ${body}`);
    }

    const json = await res.json() as {
        data?: Array<{ url?: string; b64_json?: string }>;
    };

    const images = (json.data ?? [])
        .map((item): GeneratedImage | null => {
            if (item.url) return { url: item.url };
            if (item.b64_json) return { base64: `data:image/png;base64,${item.b64_json}` };
            return null;
        })
        .filter((x): x is GeneratedImage => x !== null);

    if (images.length === 0) {
        throw new Error('AI 生图响应中未返回图片数据');
    }

    logger.info({ count: images.length }, '[AI-Image] 生图完成');
    return images;
}

function getImageBaseUrl(): string {
    const base = process.env.AI_IMAGE_API_BASE || process.env.AI_API_BASE;
    if (!base) throw new Error('未配置 AI_IMAGE_API_BASE 或 AI_API_BASE 环境变量');
    return base.replace(/\/+$/, '');
}

function getImageModel(): string {
    return process.env.AI_IMAGE_MODEL || 'gpt-image-1';
}

function getImageHeaders(): Record<string, string> {
    const key = process.env.AI_IMAGE_API_KEY || process.env.AI_API_KEY;
    if (!key) throw new Error('未配置 AI_IMAGE_API_KEY 或 AI_API_KEY 环境变量');
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`,
    };
}

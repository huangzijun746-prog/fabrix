/**
 * AI 生图服务
 */

import { generateImage } from '../lib/ai-image-client.js';
import { chatCompletion, AiUpstreamError } from '../lib/ai-client.js';
import { buildGarmentDescribeMessages } from '../lib/ai-prompts.js';
import UploadService from './upload.service.js';
import { BusinessException } from '../lib/exceptions.js';
import { logger } from '../lib/logger.js';

export interface ImageTemplate {
    id: string;
    name: string;
    desc: string;
    promptTemplate: string;
    size: '1024x1024' | '1024x1536' | '1536x1024';
    category: 'outfit' | 'product' | 'scene' | 'artistic';
}

const TEMPLATES: ImageTemplate[] = [
    {
        id: 'outfit-street',
        name: '街拍穿搭',
        desc: '生成时尚街拍风格的穿搭展示图',
        // 风格由模板本身承担（街拍），{{product}} 只需如实描述这套单品
        promptTemplate:
            '时尚街拍风格全身人像摄影，模特穿着这套穿搭：{{product}}。都市街道背景，自然光，真实质感，杂志大片水准，高清，专业时尚摄影，画面干净无文字水印。',
        size: '1024x1536',
        category: 'outfit',
    },
    {
        id: 'outfit-minimal',
        name: '极简穿搭',
        desc: '生成简约干净的穿搭平铺图',
        promptTemplate:
            '极简风格商品平铺摄影，画面中整齐摆放这套穿搭单品：{{product}}。纯白背景，柔和阴影，高级质感，大量留白，高清，专业商品摄影，画面干净无文字水印。',
        size: '1024x1024',
        category: 'outfit',
    },
    {
        id: 'product-studio',
        name: '商品棚拍',
        desc: '专业影棚风格的商品展示图',
        promptTemplate:
            'Professional studio product photography of {{product}}, {{color}} color, clean background, perfect lighting, commercial quality, e-commerce style, high detail, 8k resolution',
        size: '1024x1024',
        category: 'product',
    },
    {
        id: 'product-lifestyle',
        name: '生活场景',
        desc: '将商品融入生活场景的展示图',
        promptTemplate:
            'Lifestyle product photography featuring {{product}}, placed in a {{scene}}, warm and inviting atmosphere, natural lighting, editorial magazine style, high quality, 8k',
        size: '1536x1024',
        category: 'product',
    },
    {
        id: 'scene-outdoor',
        name: '户外场景',
        desc: '户外自然光环境的穿搭展示',
        promptTemplate:
            'Outdoor fashion photography, model wearing {{product}}, {{scene}} background, golden hour lighting, {{style}} mood, editorial quality, cinematic composition, 8k resolution',
        size: '1024x1536',
        category: 'scene',
    },
    {
        id: 'artistic-watercolor',
        name: '水彩艺术',
        desc: '将穿搭转化为水彩艺术画风',
        promptTemplate:
            'Watercolor art illustration of {{product}}, {{style}} fashion style, delicate brush strokes, soft pastel colors, artistic fashion illustration, high resolution, elegant composition',
        size: '1024x1024',
        category: 'artistic',
    },
    {
        id: 'artistic-sketch',
        name: '时尚手绘',
        desc: '时装设计师手绘风格的穿搭图',
        promptTemplate:
            'Fashion design sketch illustration of {{product}}, {{style}} style, elegant line art with light watercolor accents, professional fashion illustration, designer sketchbook style, high detail',
        size: '1024x1536',
        category: 'artistic',
    },
    {
        id: 'free-prompt',
        name: '自由创作',
        desc: '输入自定义提示词，自由生成图片',
        promptTemplate: '{{prompt}}',
        size: '1024x1024',
        category: 'artistic',
    },
];

export default new class AiImageService {

    getTemplates(): ImageTemplate[] {
        return TEMPLATES;
    }

    getTemplate(id: string): ImageTemplate | undefined {
        return TEMPLATES.find((t) => t.id === id);
    }

    async generateFromTemplate(
        templateId: string,
        variables: Record<string, string>,
        referenceImages?: string[],
    ): Promise<string> {
        const template = this.getTemplate(templateId);
        if (!template) {
            throw new BusinessException(`未找到模板: ${templateId}`, 400);
        }

        let templateText = template.promptTemplate;

        // 有参考图时，先让视觉模型读图，用真实单品信息替换 {{product}}
        // （必须在 renderTemplate 之前替换，否则占位符已被渲染掉）
        if (referenceImages?.length && templateText.includes('{{product}}')) {
            const described = await this.describeGarments(referenceImages);
            if (described) {
                templateText = templateText.replace(/\{\{product\}\}/g, described);
            }
        }

        const prompt = this.renderTemplate(templateText, variables);

        if (!prompt || prompt.trim().length === 0) {
            throw new BusinessException('生成的提示词为空，请补充变量', 400);
        }

        return this.generate(prompt, template.size);
    }

    /**
     * 让视觉模型把用户真实的衣物照片转写成一段描述。
     * 上游生图接口不接受参考图，这是让生成结果贴近实物的唯一途径；
     * 失败时返回空串，调用方回落到原本的变量文本，不阻断生图。
     */
    private async describeGarments(imageUrls: string[]): Promise<string> {
        const { messages, temperature, maxTokens } = buildGarmentDescribeMessages(
            imageUrls.slice(0, 4),
        );

        try {
            const text = await chatCompletion({ messages, temperature, maxTokens });
            return text.replace(/^["「『]|["」』]$/g, '').trim();
        } catch (err) {
            if (err instanceof AiUpstreamError) {
                logger.warn({ status: err.status }, '[AiImageService] 参考图识别失败，回落到文本变量');
            } else {
                logger.warn({ err: (err as Error).message }, '[AiImageService] 参考图识别异常，回落到文本变量');
            }
            return '';
        }
    }

    async generateFree(
        prompt: string,
        size?: '1024x1024' | '1024x1536' | '1536x1024',
        referenceImages?: string[],
    ): Promise<string> {
        if (!prompt || prompt.trim().length < 5) {
            throw new BusinessException('提示词至少需要 5 个字符', 400);
        }

        // 有参考图时把读图结果追加到用户提示词后面，让画面更贴近实物
        let finalPrompt = prompt;
        if (referenceImages?.length) {
            const described = await this.describeGarments(referenceImages);
            if (described) {
                finalPrompt = `${prompt}\n\n需要还原的单品：${described}`;
            }
        }

        if (finalPrompt.length > 2000) {
            throw new BusinessException('提示词不能超过 2000 个字符', 400);
        }

        return this.generate(finalPrompt, size);
    }

    private async generate(prompt: string, size?: string): Promise<string> {
        try {
            logger.info({ promptLen: prompt.length, size }, '[AiImageService] 开始生图');

            const images = await generateImage({
                prompt,
                size: (size as any) || '1024x1024',
            });

            const result = images[0];
            if (!result) {
                throw new Error('AI 生图未返回有效结果');
            }

            let blob: Blob;
            const filename = `ai-gen-${Date.now()}.png`;

            if (result.base64) {
                logger.info('[AiImageService] 收到 base64 数据，正在转换...');
                blob = this.base64ToBlob(result.base64);
            } else if (result.url) {
                logger.info({ url: result.url.substring(0, 80) }, '[AiImageService] 下载生成图片...');
                const imgRes = await fetch(result.url);
                if (!imgRes.ok) {
                    throw new Error(`下载生成图片失败 (${imgRes.status})`);
                }
                blob = await imgRes.blob();
            } else {
                throw new Error('AI 生图未返回有效 URL 或 base64 数据');
            }

            const persistentUrl = await UploadService.upload(blob, filename);
            logger.info({ persistentUrl }, '[AiImageService] 生图上传完成');

            return persistentUrl;
        } catch (err: any) {
            logger.error({ err: err.message }, '[AiImageService] 生图流程失败');
            if (err instanceof BusinessException) throw err;
            throw new BusinessException(err.message || 'AI 生图失败，请稍后再试', 503);
        }
    }

    private base64ToBlob(dataUri: string): Blob {
        const [header, base64Data] = dataUri.split(',');
        if (!base64Data) {
            throw new Error('无效的 base64 data URI');
        }

        const mimeMatch = header.match(/data:([^;]+);/);
        const mimeType = mimeMatch?.[1] || 'image/png';

        const byteChars = atob(base64Data);
        const byteArray = new Uint8Array(byteChars.length);
        for (let i = 0; i < byteChars.length; i++) {
            byteArray[i] = byteChars.charCodeAt(i);
        }

        return new Blob([byteArray], { type: mimeType });
    }

    private renderTemplate(template: string, variables: Record<string, string>): string {
        return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
            return variables[key] || '';
        });
    }
};

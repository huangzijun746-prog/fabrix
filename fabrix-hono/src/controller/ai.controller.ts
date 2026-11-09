/**
 * AI 控制器
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { stream } from 'hono/streaming';
import { tokenManager } from '../middlewares/tokenManager.js';
import AiService from '../services/ai.service.js';
import AiImageService from '../services/ai-image.service.js';
import type { PolishScene } from '../lib/ai-prompts.js';

const aiRouter = new Hono();

const PolishSchema = z.object({
    scene: z.enum([
        'product_name',
        'product_desc',
        'product_detail',
        'feed_title',
        'feed_desc',
    ]),
    text: z.string().min(1).max(2000),
    context: z.record(z.string(), z.string()).optional(),
});

/**
 * SSE 流式润色，返回 text/event-stream
 */
aiRouter.post(
    '/polish',
    tokenManager.authenticate(),
    zValidator('json', PolishSchema),
    async (c) => {
        const { scene, text, context } = c.req.valid('json');

        c.header('Content-Type', 'text/event-stream');
        c.header('Cache-Control', 'no-cache');
        c.header('Connection', 'keep-alive');
        c.header('X-Accel-Buffering', 'no');

        return stream(c, async (sseStream) => {
            try {
                const aiStream = await AiService.polishStream(
                    scene as PolishScene,
                    text,
                    context,
                );

                const reader = aiStream.getReader();

                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    await sseStream.write(`data: ${JSON.stringify({ text: value })}\n\n`);
                }

                await sseStream.write(`data: [DONE]\n\n`);
            } catch (err: any) {
                await sseStream.write(
                    `data: ${JSON.stringify({ error: 'AI 服务异常' })}\n\n`,
                );
                await sseStream.write(`data: [DONE]\n\n`);
            }
        });
    },
);

/**
 * 返回所有可用的 AI 生图预制模板
 */
aiRouter.get(
    '/image-templates',
    tokenManager.authenticate(),
    (c) => {
        const templates = AiImageService.getTemplates();
        return c.json({
            code: 0,
            data: templates.map((t) => {
                const vars: string[] = [];
                t.promptTemplate.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
                    if (!vars.includes(key)) vars.push(key);
                    return '';
                });
                return {
                    id: t.id,
                    name: t.name,
                    desc: t.desc,
                    size: t.size,
                    category: t.category,
                    variables: vars,
                };
            }),
        });
    },
);

const GenerateImageSchema = z.object({
    templateId: z.string().min(1),
    variables: z.record(z.string(), z.string()).default({}),
    size: z.enum(['1024x1024', '1024x1536', '1536x1024']).optional(),
    /** 参考图（真实衣物照片），用于把实物信息带进提示词 */
    referenceImages: z.array(z.string().url()).max(4).optional(),
});

/**
 * 使用模板或自由提示词生成图片
 */
aiRouter.post(
    '/generate-image',
    tokenManager.authenticate(),
    zValidator('json', GenerateImageSchema),
    async (c) => {
        const { templateId, variables, size, referenceImages } = c.req.valid('json');

        let url: string;

        if (templateId === 'free-prompt') {
            url = await AiImageService.generateFree(variables.prompt || '', size, referenceImages);
        } else {
            url = await AiImageService.generateFromTemplate(templateId, variables, referenceImages);
        }

        return c.json({
            code: 0,
            data: { url },
            message: '图片生成成功',
        });
    },
);

export default aiRouter;
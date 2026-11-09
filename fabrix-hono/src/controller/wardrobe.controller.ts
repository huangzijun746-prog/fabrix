/**
 * 衣橱管理 控制器
 */
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import WardrobeService from '../services/wardrobe.service.js';
import UploadService from '../services/upload.service.js';
import { tokenManager } from '../middlewares/tokenManager.js';
import { BusinessException } from '../lib/exceptions.js';

const wardrobeRouter = new Hono();

const VectorSchema = z.object({
    formal: z.number().min(0).max(100),
    minimal: z.number().min(0).max(100),
    street: z.number().min(0).max(100),
    classic: z.number().min(0).max(100),
    cool: z.number().min(0).max(100),
});

const AIAnalysisSchema = z.object({
    style_identity: z.string().optional(),
    visual_elements: z.string().optional(),
    structure_details: z.string().optional(),
    fashion_analysis: z.string().optional(),
    matching_advice: z.string().optional(),
}).optional();

const AddItemSchema = z.object({
    image: z.string().url('图片地址格式不正确'),
    title: z.string().min(1).max(200),
    desc: z.string().optional(),
    category: z.enum(['tops', 'bottoms', 'outerwear', 'dresses', 'shoes', 'accessories']),
    color: z.string().optional(),
    brand: z.string().optional(),
    purchasedAt: z.string().optional(),
    tags: z.array(z.string()).optional(),
    vector: VectorSchema.optional(),
    aiGenerated: z.boolean().optional(),
    aiAnalysis: AIAnalysisSchema,
});

const PatchItemSchema = z.object({
    title: z.string().min(1).max(200).optional(),
    desc: z.string().optional(),
    tags: z.array(z.string()).optional(),
    vector: VectorSchema.optional(),
});

wardrobeRouter.use('*', tokenManager.authenticate());

wardrobeRouter.post('/upload', async (c) => {
    const body = await c.req.parseBody();
    const file = body['file'];
    if (!file || typeof file === 'string') {
        throw new BusinessException('请上传图片文件', 400);
    }
    const url = await UploadService.upload(file as File);
    return c.resOk({ url }, '上传成功');
});

wardrobeRouter.get('/items', async (c) => {
    const uid = (c.get('jwtPayload') as any).uid;
    const category = c.req.query('category');
    const data = await WardrobeService.getItems(uid, category);
    return c.resOk(data, '获取衣橱成功');
});

wardrobeRouter.post('/items', zValidator('json', AddItemSchema), async (c) => {
    const uid = (c.get('jwtPayload') as any).uid;
    const body = c.req.valid('json');
    const data = await WardrobeService.addItem(uid, body);
    return c.resOk(data, '添加成功');
});

wardrobeRouter.patch('/items/:id', zValidator('json', PatchItemSchema), async (c) => {
    const uid = (c.get('jwtPayload') as any).uid;
    const id = c.req.param('id');
    const patch = c.req.valid('json');
    const data = await WardrobeService.updateItem(uid, id, patch);
    return c.resOk(data, '更新成功');
});

wardrobeRouter.delete('/items/:id', async (c) => {
    const uid = (c.get('jwtPayload') as any).uid;
    const id = c.req.param('id');
    await WardrobeService.deleteItem(uid, id);
    return c.resOk(null, '删除成功');
});

wardrobeRouter.post('/ai-recognize', zValidator('json', z.object({ imageUrl: z.string().url() })), async (c) => {
    const { imageUrl } = c.req.valid('json');
    const data = await WardrobeService.aiRecognize(imageUrl);
    return c.resOk(data, 'AI 识图成功');
});

wardrobeRouter.post('/ai-outfit', zValidator('json', z.object({
    weather: z.string().optional(),
    schedule: z.array(z.string()).optional(),
    force: z.boolean().optional(),
}).optional().default({})), async (c) => {
    const uid = (c.get('jwtPayload') as any).uid;
    const { force, ...ctx } = c.req.valid('json');
    const data = await WardrobeService.aiOutfit(uid, ctx, force ?? false);
    return c.resOk(data, 'AI 搭配生成成功');
});

/**
 * 「自己搭」点评：用户从衣橱挑几件组成一套，AI 点评这个组合
 */
wardrobeRouter.post('/critique', zValidator('json', z.object({
    itemIds: z.array(z.string().uuid()).min(2).max(8),
})), async (c) => {
    const uid = (c.get('jwtPayload') as any).uid;
    const { itemIds } = c.req.valid('json');
    const data = await WardrobeService.critiqueOutfit(uid, itemIds);
    return c.resOk(data, '点评完成');
});

/**
 * 「今日实拍」点评：上传一张全身照，AI 点评真实上身效果
 */
wardrobeRouter.post('/critique-worn', zValidator('json', z.object({
    photoUrl: z.string().url(),
})), async (c) => {
    const { photoUrl } = c.req.valid('json');
    const data = await WardrobeService.critiqueWornLook(photoUrl);
    return c.resOk(data, '点评完成');
});

// ── 搭配收藏 ──────────────────────────────────────────────────
wardrobeRouter.get('/outfits', async (c) => {
    const uid = (c.get('jwtPayload') as any).uid;
    const data = await WardrobeService.listOutfits(uid);
    return c.resOk(data, '获取搭配成功');
});

wardrobeRouter.post('/outfits', zValidator('json', z.object({
    reason: z.string().min(1),
    itemIds: z.array(z.string().uuid()),
    imageUrl: z.string().url().optional(),
})), async (c) => {
    const uid = (c.get('jwtPayload') as any).uid;
    const data = await WardrobeService.saveOutfit(uid, c.req.valid('json'));
    return c.resOk(data, '收藏成功');
});

wardrobeRouter.delete('/outfits/:id', async (c) => {
    const uid = (c.get('jwtPayload') as any).uid;
    await WardrobeService.deleteOutfit(uid, c.req.param('id'));
    return c.resOk(null, '已删除');
});

export default wardrobeRouter;

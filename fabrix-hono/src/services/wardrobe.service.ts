/**
 *  衣橱服务
 */

import { eq, and, desc, inArray } from 'drizzle-orm';
import { db } from '../repositories/pg-client.js';
import { wardrobeItems, users, outfits } from '../repositories/schema/index.js';
import { BusinessException } from '../lib/exceptions.js';
import { chatCompletion, AiUpstreamError } from '../lib/ai-client.js';
import { buildWardrobeRecognizeMessages, buildOutfitMessages, buildOutfitCritiqueMessages, buildWornLookCritiqueMessages, type OutfitCritique } from '../lib/ai-prompts.js';
import { redis } from '../repositories/redis-client.js';

export interface AIAnalysis {
    style_identity?: string;
    visual_elements?: string;
    structure_details?: string;
    fashion_analysis?: string;
    matching_advice?: string;
}

export interface AddItemBody {
    image: string;
    title: string;
    desc?: string;
    category: string;
    color?: string;
    brand?: string;
    purchasedAt?: string;
    tags?: string[];
    vector?: { formal: number; minimal: number; street: number; classic: number; cool: number };
    aiGenerated?: boolean;
    aiAnalysis?: AIAnalysis;
}

export default new class WardrobeService {
    async getItems(userId: string, category?: string) {
        const conditions = [eq(wardrobeItems.userId, userId)];
        if (category && category !== 'all') {
            conditions.push(eq(wardrobeItems.category, category));
        }
        return db.select().from(wardrobeItems).where(and(...conditions));
    }

    async addItem(userId: string, body: AddItemBody) {
        const inserted = await db
            .insert(wardrobeItems)
            .values({
                userId,
                image: body.image,
                title: body.title,
                desc: body.desc,
                category: body.category,
                color: body.color,
                brand: body.brand,
                purchasedAt: body.purchasedAt,
                tags: body.tags ?? [],
                vector: body.vector,
                aiGenerated: body.aiGenerated ?? false,
                aiAnalysis: body.aiAnalysis,
            })
            .returning();
        return inserted[0];
    }

    async updateItem(userId: string, id: string, patch: Partial<Pick<AddItemBody, 'title' | 'desc' | 'tags' | 'vector'>>) {
        const rows = await db
            .update(wardrobeItems)
            .set(patch)
            .where(and(eq(wardrobeItems.id, id), eq(wardrobeItems.userId, userId)))
            .returning();
        if (!rows.length) throw new BusinessException('衣物不存在', 404);
        return rows[0];
    }

    async deleteItem(userId: string, id: string) {
        const rows = await db
            .delete(wardrobeItems)
            .where(and(eq(wardrobeItems.id, id), eq(wardrobeItems.userId, userId)))
            .returning({ id: wardrobeItems.id });
        if (!rows.length) throw new BusinessException('衣物不存在', 404);
    }


    async aiRecognize(imageUrl: string) {
        const { messages, temperature, maxTokens } = buildWardrobeRecognizeMessages(imageUrl);

        let raw: string;
        try {
            raw = await chatCompletion({ messages, temperature, maxTokens });
        } catch (err) {
            if (err instanceof AiUpstreamError) {
                throw new BusinessException(err.friendly, 503);
            }
            throw err;
        }


        let parsed: any;
        try {

            const jsonMatch = raw.match(/```json\s*([\s\S]*?)```/) ?? raw.match(/\{[\s\S]*\}/);
            const jsonStr = jsonMatch ? (jsonMatch[1] ?? jsonMatch[0]) : raw;
            parsed = JSON.parse(jsonStr.trim());
        } catch {
            throw new BusinessException('AI 识图结果解析失败，请重试', 500);
        }


        const validCategories = ['tops', 'bottoms', 'outerwear', 'dresses', 'shoes', 'accessories'];
        const category = validCategories.includes(parsed.category) ? parsed.category : 'tops';


        const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v || 0)));
        const vector = {
            formal: clamp(parsed.vector?.formal),
            minimal: clamp(parsed.vector?.minimal),
            street: clamp(parsed.vector?.street),
            classic: clamp(parsed.vector?.classic),
            cool: clamp(parsed.vector?.cool),
        };

        return {
            title: String(parsed.title || 'AI 识别服装').slice(0, 200),
            desc: String(parsed.analysis?.style_identity || '').slice(0, 500),
            category,
            color: String(parsed.color || '').slice(0, 50),
            tags: Array.isArray(parsed.tags) ? parsed.tags.map(String).slice(0, 10) : [],
            vector,
            analysis: {
                style_identity: String(parsed.analysis?.style_identity || ''),
                visual_elements: String(parsed.analysis?.visual_elements || ''),
                structure_details: String(parsed.analysis?.structure_details || ''),
                fashion_analysis: String(parsed.analysis?.fashion_analysis || ''),
                matching_advice: String(parsed.analysis?.matching_advice || ''),
            },
        };
    }


    async aiOutfit(userId: string, ctx?: { weather?: string; schedule?: string[] }, force = false) {
        const items = await this.getItems(userId);
        if (!items.length) throw new BusinessException('衣橱为空，无法生成搭配', 200);


        const dateStr = new Date().toISOString().slice(0, 10);
        const cacheKey = `wardrobe:outfit:${userId}:${dateStr}`;
        if (!force) {
            const cached = await redis.get(cacheKey).catch(() => null);
            if (cached) return JSON.parse(cached);
        }


        const [user] = await db
            .select({ height: users.height, weight: users.weight })
            .from(users)
            .where(eq(users.id, userId))
            .limit(1);

        const wardrobeCtx = items.map((item) => ({
            id: item.id,
            title: item.title,
            category: item.category,
            color: item.color ?? undefined,
            tags: (item.tags as string[]) ?? [],
            vector: (item.vector as any) ?? { formal: 50, minimal: 50, street: 50, classic: 50, cool: 50 },
        }));

        const { messages, temperature, maxTokens } = buildOutfitMessages({
            weather: ctx?.weather,
            scheduleLabels: ctx?.schedule,
            wardrobeItems: wardrobeCtx,
            userProfile: user ? {
                height: user.height ? Number(user.height) : null,
                weight: user.weight ? Number(user.weight) : null,
            } : undefined,
        });

        try {
            const raw = await chatCompletion({ messages, temperature, maxTokens });
            const parsed = JSON.parse(raw.replace(/```json?\n?/g, '').replace(/```/g, '').trim());


            const picksMap = new Map((parsed.picks as { id: string; label: string }[]).map((p) => [p.id, p.label]));
            const pickedItems = items
                .filter((item) => picksMap.has(item.id))
                .map((item) => ({
                    id: item.id,
                    name: item.title,
                    desc: item.desc ?? '',
                    price: 0,
                    image: item.image,
                    category: item.category,
                    label: picksMap.get(item.id) ?? item.category,
                    color: item.color ?? undefined,
                    tags: (item.tags as string[]) ?? [],
                }));


            const finalItems = pickedItems.length > 0 ? pickedItems : items.slice(0, 3).map((item, i) => ({
                id: item.id,
                name: item.title,
                desc: item.desc ?? '',
                price: 0,
                image: item.image,
                category: item.category,
                label: ['外套', '上衣', '裤装'][i] ?? '配饰',
                color: item.color ?? undefined,
                tags: (item.tags as string[]) ?? [],
            }));

            const result = {
                reason: String(parsed.reason || '根据今日天气与日程，AI 为你搭配了这套 Look。'),
                items: finalItems,
                generatedAt: new Date().toISOString(),
            };

            await redis.set(cacheKey, JSON.stringify(result), 'EX', 26 * 60 * 60).catch(() => { });
            return result;
        } catch (err) {
            console.error('[Wardrobe] AI outfit 失败，使用兜底:', err);

            const labels = ['外套', '上衣', '裤装'];
            return {
                reason: '根据今日天气与日程，AI 从你的衣橱中搭配了这套 Look。',
                items: items.slice(0, 3).map((item, i) => ({
                    id: item.id,
                    name: item.title,
                    desc: item.desc ?? '',
                    price: 0,
                    image: item.image,
                    category: item.category,
                    label: labels[i] ?? '配饰',
                    color: item.color ?? undefined,
                    tags: (item.tags as string[]) ?? [],
                })),
                generatedAt: new Date().toISOString(),
            };
        }
    }

    /**
     * 「自己搭」：点评用户从衣橱里挑出的这套组合。
     * 点评对象是用户的搭配判断（不是 AI 自己的推荐），所以不存在自评自夸。
     */
    async critiqueOutfit(userId: string, itemIds: string[]): Promise<OutfitCritique> {
        if (itemIds.length < 2) {
            throw new BusinessException('至少选择 2 件单品才能点评搭配', 400);
        }

        const items = await db
            .select()
            .from(wardrobeItems)
            .where(and(eq(wardrobeItems.userId, userId), inArray(wardrobeItems.id, itemIds)));

        if (!items.length) {
            throw new BusinessException('所选单品不存在', 404);
        }

        const { messages, temperature, maxTokens } = buildOutfitCritiqueMessages({
            items: items.map((i) => ({
                title: i.title,
                category: i.category,
                color: i.color ?? undefined,
                tags: (i.tags as string[]) ?? [],
                image: i.image,
            })),
        });

        const critique = this.parseCritique(
            await this.callCritique(messages, temperature, maxTokens),
        );

        return this.applyStructuralCap(critique, items.map((i) => i.category));
    }

    /**
     * 「成不成套」是能从数据直接算出来的，不该交给模型判断。
     *
     * 视觉模型（免费档 glm-4v-flash）对这类硬伤不敏感：实测「4 双鞋」和
     * 「西装 + 白T + 白裤 + 白鞋」能拿到相近的分，模型只是笼统地给了个中间值。
     * 所以这里把结构性缺陷做成确定性的分数上限，模型只负责配色、层次这些它真能判断的部分。
     */
    private applyStructuralCap(critique: OutfitCritique, categories: string[]): OutfitCritique {
        const kinds = new Set(categories);
        const cap = (() => {
            if (kinds.size === 1) return { score: 30, reason: '全是同一类单品，凑不成一套搭配' };
            if (!kinds.has('bottoms') && !kinds.has('dresses')) {
                return { score: 60, reason: '缺少下装，这套还不完整' };
            }
            if (!kinds.has('shoes')) return { score: 72, reason: '缺少鞋子，这套还不完整' };
            return null;
        })();

        if (!cap || critique.score <= cap.score) return critique;

        return {
            ...critique,
            score: cap.score,
            issues: [cap.reason, ...critique.issues].slice(0, 3),
        };
    }

    /** 「今日实拍」：点评用户上传的全身照 */
    async critiqueWornLook(photoUrl: string): Promise<OutfitCritique> {
        const { messages, temperature, maxTokens } = buildWornLookCritiqueMessages(photoUrl);
        return this.parseCritique(
            await this.callCritique(messages, temperature, maxTokens),
        );
    }

    /** 调视觉模型，把上游错误翻译成可读提示 */
    private async callCritique(
        messages: Parameters<typeof chatCompletion>[0]['messages'],
        temperature: number,
        maxTokens: number,
    ): Promise<string> {
        try {
            return await chatCompletion({ messages, temperature, maxTokens });
        } catch (err) {
            if (err instanceof AiUpstreamError) {
                throw new BusinessException(err.friendly, 503);
            }
            throw err;
        }
    }

    /** 解析点评 JSON，字段缺失或越界时兜底，避免前端拿到半截数据 */
    private parseCritique(raw: string): OutfitCritique {
        let parsed: any;
        try {
            const jsonMatch = raw.match(/```json\s*([\s\S]*?)```/) ?? raw.match(/\{[\s\S]*\}/);
            const jsonStr = jsonMatch ? (jsonMatch[1] ?? jsonMatch[0]) : raw;
            parsed = JSON.parse(jsonStr.trim());
        } catch {
            throw new BusinessException('AI 点评结果解析失败，请重试', 500);
        }

        const toList = (v: unknown): string[] =>
            Array.isArray(v) ? v.map(String).filter(Boolean).slice(0, 3) : [];

        const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0)));

        return {
            score,
            verdict: String(parsed.verdict || '').slice(0, 40) || '已完成点评',
            highlights: toList(parsed.highlights),
            issues: toList(parsed.issues),
            occasion: String(parsed.occasion || '').slice(0, 20),
            advice: String(parsed.advice || '').slice(0, 80),
            // 模型用来校准分数的那条标尺，前端不展示，只用于排查评分总是同一个值的问题
            close: parsed.close ? String(parsed.close).slice(0, 40) : undefined,
        };
    }

    /** 把 outfits 行组装成含单品缩略图的 DTO（列表与保存共用，保证返回结构一致） */
    private async enrichOutfits(userId: string, rows: (typeof outfits.$inferSelect)[]) {
        if (!rows.length) return [];

        // 批量取出所有涉及的单品，组装缩略图
        const allIds = Array.from(new Set(rows.flatMap((r) => (r.itemIds as string[]) ?? [])));
        const items = allIds.length
            ? await db
                .select()
                .from(wardrobeItems)
                .where(and(eq(wardrobeItems.userId, userId), inArray(wardrobeItems.id, allIds)))
            : [];
        const itemMap = new Map(items.map((i) => [i.id, i]));

        return rows.map((r) => ({
            id: r.id,
            reason: r.reason,
            imageUrl: r.imageUrl ?? undefined,
            itemIds: (r.itemIds as string[]) ?? [],
            items: ((r.itemIds as string[]) ?? [])
                .map((id) => itemMap.get(id))
                .filter((i): i is NonNullable<typeof i> => Boolean(i))
                .map((i, idx) => ({
                    id: i.id,
                    name: i.title,
                    desc: i.desc ?? '',
                    price: 0,
                    image: i.image,
                    category: i.category,
                    label: ['外套', '上衣', '裤装', '鞋子', '配饰'][idx] ?? '单品',
                    color: i.color ?? undefined,
                    tags: (i.tags as string[]) ?? [],
                })),
            createdAt: r.createdAt,
        }));
    }

    /** 收藏的搭配列表（含单品缩略图） */
    async listOutfits(userId: string) {
        const rows = await db
            .select()
            .from(outfits)
            .where(eq(outfits.userId, userId))
            .orderBy(desc(outfits.createdAt));

        return this.enrichOutfits(userId, rows);
    }

    /** 保存一套搭配 */
    async saveOutfit(userId: string, body: { reason: string; itemIds: string[]; imageUrl?: string }) {
        const inserted = await db
            .insert(outfits)
            .values({
                userId,
                reason: body.reason,
                itemIds: body.itemIds,
                imageUrl: body.imageUrl,
            })
            .returning();

        const [dto] = await this.enrichOutfits(userId, inserted);
        return dto;
    }

    /** 删除收藏的搭配 */
    async deleteOutfit(userId: string, id: string) {
        const rows = await db
            .delete(outfits)
            .where(and(eq(outfits.id, id), eq(outfits.userId, userId)))
            .returning({ id: outfits.id });
        if (!rows.length) throw new BusinessException('搭配不存在', 404);
    }
};

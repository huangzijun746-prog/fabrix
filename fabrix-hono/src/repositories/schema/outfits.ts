import { pgTable, uuid, text, jsonb, timestamp, index } from 'drizzle-orm/pg-core';
import { users } from './users.js';

/** 用户收藏的 AI 搭配方案 */
export const outfits = pgTable('outfits', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    /** AI 给出的搭配理由 */
    reason: text('reason').notNull(),
    /** 参与搭配的衣橱单品 ID 列表 */
    itemIds: jsonb('item_ids').$type<string[]>().notNull().default([]),
    /** AI 生成的效果图 URL（可选） */
    imageUrl: text('image_url'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
    index('outfits_user_id_idx').on(t.userId),
]);

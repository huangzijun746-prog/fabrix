import { pgTable, uuid, varchar, text, boolean, integer, jsonb, timestamp } from 'drizzle-orm/pg-core';
import { users } from './users.js';

export const wardrobeItems = pgTable('wardrobe_items', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    image: text('image').notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    desc: text('desc'),
    category: varchar('category', { length: 50 }).notNull(),
    color: varchar('color', { length: 50 }),
    brand: varchar('brand', { length: 100 }),
    purchasedAt: varchar('purchased_at', { length: 20 }),
    tags: jsonb('tags').$type<string[]>().default([]),
    vector: jsonb('vector').$type<{
        formal: number;
        minimal: number;
        street: number;
        classic: number;
        cool: number;
    }>(),
    aiGenerated: boolean('ai_generated').default(false),
    aiAnalysis: jsonb('ai_analysis').$type<{
        style_identity?: string;
        visual_elements?: string;
        structure_details?: string;
        fashion_analysis?: string;
        matching_advice?: string;
    }>(),
    createdAt: timestamp('created_at').defaultNow(),
});

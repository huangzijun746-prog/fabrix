import { pgTable, uuid, varchar, text, integer, boolean, jsonb, timestamp } from 'drizzle-orm/pg-core';
import { users } from './users.js';

export const feedItems = pgTable('feed_items', {
    id: uuid('id').defaultRandom().primaryKey(),
    authorId: uuid('author_id').notNull(),
    image: text('image'),
    images: jsonb('images').$type<string[]>().default([]),
    tag: varchar('tag', { length: 50 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    desc: text('desc'),
    topics: jsonb('topics').$type<string[]>().default([]),
    likes: integer('likes').default(0),
    comments: integer('comments').default(0),
    collects: integer('collects').default(0),
    views: integer('views').default(0),
    productIds: jsonb('product_ids').$type<string[]>().default([]),
    publishedAt: timestamp('published_at').defaultNow(),
    hidden: boolean('hidden').default(false),
    isDeleted: boolean('is_deleted').default(false),
    createdAt: timestamp('created_at').defaultNow(),
});

export const feedLikes = pgTable('feed_likes', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id),
    feedItemId: uuid('feed_item_id').notNull().references(() => feedItems.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow(),
});

export const feedCollects = pgTable('feed_collects', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id),
    feedItemId: uuid('feed_item_id').notNull().references(() => feedItems.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow(),
});

export const feedComments = pgTable('feed_comments', {
    id: uuid('id').defaultRandom().primaryKey(),
    feedItemId: uuid('feed_item_id').notNull().references(() => feedItems.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id),
    parentId: uuid('parent_id'),
    replyToId: uuid('reply_to_id'),
    content: text('content').notNull(),
    likes: integer('likes').default(0),
    isDeleted: boolean('is_deleted').default(false),
    createdAt: timestamp('created_at').defaultNow(),
});

export const feedCommentLikes = pgTable('feed_comment_likes', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id),
    commentId: uuid('comment_id').notNull().references(() => feedComments.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow(),
});

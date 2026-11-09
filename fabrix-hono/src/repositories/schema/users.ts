import { pgTable, uuid, varchar, text, timestamp, boolean, uniqueIndex, pgEnum, integer, real } from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['user', 'studio', 'admin']);

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  phone: varchar('phone', { length: 20 }).unique(),
  account: varchar('account', { length: 50 }).unique(),
  passwordHash: varchar('password_hash', { length: 255 }),
  nickname: varchar('nickname', { length: 50 }),
  avatar: text('avatar'),
  bio: text('bio'),
  role: userRoleEnum('role').default('user'),
  lastIp: varchar('last_ip', { length: 45 }),
  lastAdcode: varchar('last_adcode', { length: 12 }),
  isActive: boolean('is_active').default(true),
  height: real('height'),
  weight: real('weight'),
  bust: real('bust'),
  waist: real('waist'),
  hip: real('hip'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const userFollows = pgTable('user_follows', {
  id: uuid('id').defaultRandom().primaryKey(),
  followerId: uuid('follower_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  followingId: uuid('following_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').defaultNow(),
}, (t) => [
  uniqueIndex('user_follows_unique_idx').on(t.followerId, t.followingId),
]);

export const notificationTypeEnum = pgEnum('notification_type', [
  'like',
  'comment',
  'follow',
  'new_post',
  'system',
  'message',
]);

export const notifications = pgTable('notifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: notificationTypeEnum('type').notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  content: text('content'),
  avatar: varchar('avatar', { length: 500 }),
  targetId: uuid('target_id'),
  targetType: varchar('target_type', { length: 50 }),
  read: boolean('read').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('notifications_user_created_idx').on(t.userId, t.createdAt),
]);

export const conversationTargetTypeEnum = pgEnum('conversation_target_type', ['user', 'studio']);

export const conversations = pgTable('conversations', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  targetId: uuid('target_id').notNull(),
  targetType: conversationTargetTypeEnum('target_type').notNull(),
  lastMessage: text('last_message'),
  lastMessageAt: timestamp('last_message_at'),
  unreadCount: integer('unread_count').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('conversations_user_target_idx').on(t.userId, t.targetId, t.targetType),
]);

export const messages = pgTable('messages', {
  id: uuid('id').defaultRandom().primaryKey(),
  conversationId: uuid('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  senderId: uuid('sender_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  uniqueIndex('messages_conversation_created_idx').on(t.conversationId, t.createdAt),
]);
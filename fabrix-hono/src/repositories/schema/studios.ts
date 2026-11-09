import { pgTable, uuid, varchar, text, timestamp, integer, boolean, pgEnum, jsonb } from 'drizzle-orm/pg-core';
import { users } from './users.js';

export const studioStatusEnum = pgEnum('studio_status', ['pending', 'approved', 'rejected']);

export const studios = pgTable('studios', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }).unique(),
    name: varchar('name', { length: 100 }).notNull(),
    avatar: text('avatar'),
    desc: text('desc'),
    tags: jsonb('tags').$type<string[]>().default([]),
    productCount: integer('product_count').default(0),
    status: studioStatusEnum('status').default('pending'),
    rejectReason: text('reject_reason'),
    applicantId: uuid('applicant_id').references(() => users.id, { onDelete: 'set null' }),
    appliedAt: timestamp('applied_at'),
    reviewedAt: timestamp('reviewed_at'),
    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at').defaultNow(),
});

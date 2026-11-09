/**
 * 评论服务
 */
import { eq, desc, sql, and, isNull } from 'drizzle-orm';
import { db } from '../repositories/pg-client.js';
import { feedItems, feedComments, feedCommentLikes, users } from '../repositories/schema/index.js';
import { BusinessException } from '../lib/exceptions.js';

function mapComment(r: any, likedSet: Set<string>) {
    return {
        id: r.id as string,
        parentId: r.parentId as string | null,
        replyToName: r.replyToName as string | null,
        content: r.content as string,
        likes: (r.likes ?? 0) as number,
        liked: likedSet.has(r.id as string),
        replyCount: (r.replyCount ?? 0) as number,
        createdAt: r.createdAt,
        user: {
            id: r.userId as string,
            name: (r.userName ?? '匿名') as string,
            avatar: (r.userAvatar ?? '') as string,
        },
    };
}

async function getLikedCommentIds(userId: string | null, commentIds: string[]): Promise<Set<string>> {
    if (!userId || commentIds.length === 0) return new Set();
    const rows = await db
        .select({ commentId: feedCommentLikes.commentId })
        .from(feedCommentLikes)
        .where(and(
            eq(feedCommentLikes.userId, userId),
            sql`${feedCommentLikes.commentId} in ${commentIds}`,
        ));
    return new Set(rows.map((r) => r.commentId));
}

export default new class FeedCommentService {

    async getComments(feedItemId: string, userId: string | null, params: { page?: number; pageSize?: number } = {}) {
        const { page = 1, pageSize = 20 } = params;
        const offset = (page - 1) * pageSize;

        const rows = await db
            .select({
                id: feedComments.id,
                parentId: feedComments.parentId,
                content: feedComments.content,
                likes: feedComments.likes,
                createdAt: feedComments.createdAt,
                userId: users.id,
                userName: users.nickname,
                userAvatar: users.avatar,
            })
            .from(feedComments)
            .innerJoin(users, eq(feedComments.userId, users.id))
            .where(and(eq(feedComments.feedItemId, feedItemId), isNull(feedComments.parentId), eq(feedComments.isDeleted, false)))
            .orderBy(desc(feedComments.createdAt))
            .limit(pageSize)
            .offset(offset);

        const [{ value: total }] = await db
            .select({ value: sql<number>`count(*)` })
            .from(feedComments)
            .where(and(eq(feedComments.feedItemId, feedItemId), eq(feedComments.isDeleted, false)));

        const ids = rows.map((r) => r.id);

        let replyCounts: Record<string, number> = {};
        if (ids.length > 0) {
            const rc = await db
                .select({ parentId: feedComments.parentId, count: sql<number>`count(*)` })
                .from(feedComments)
                .where(sql`${feedComments.parentId} in ${ids} and ${feedComments.isDeleted} = false`)
                .groupBy(feedComments.parentId);
            replyCounts = Object.fromEntries(rc.map((r) => [r.parentId!, Number(r.count)]));
        }

        const likedSet = await getLikedCommentIds(userId, ids);

        const items = rows.map((r) => mapComment({
            ...r,
            replyToName: null,
            replyCount: replyCounts[r.id] ?? 0,
        }, likedSet));

        return { items, total: Number(total), page, pageSize, hasMore: offset + rows.length < Number(total) };
    }

    async getReplies(commentId: string, userId: string | null) {
        const rows = await db
            .select({
                id: feedComments.id,
                parentId: feedComments.parentId,
                replyToId: feedComments.replyToId,
                content: feedComments.content,
                likes: feedComments.likes,
                createdAt: feedComments.createdAt,
                userId: users.id,
                userName: users.nickname,
                userAvatar: users.avatar,
            })
            .from(feedComments)
            .innerJoin(users, eq(feedComments.userId, users.id))
            .where(and(eq(feedComments.parentId, commentId), eq(feedComments.isDeleted, false)))
            .orderBy(feedComments.createdAt);

        const allIds = rows.map((r) => r.id);
        const likedSet = await getLikedCommentIds(userId, allIds);

        const replyToIds = [...new Set(rows.map((r) => r.replyToId).filter(Boolean))] as string[];
        let replyToNames: Record<string, string> = {};
        if (replyToIds.length > 0) {
            const commentUsers = await db
                .select({ cid: feedComments.id, name: users.nickname })
                .from(feedComments)
                .innerJoin(users, eq(feedComments.userId, users.id))
                .where(sql`${feedComments.id} in ${replyToIds}`);
            replyToNames = Object.fromEntries(commentUsers.map((r) => [r.cid, r.name ?? '匿名']));
        }

        let subReplyCounts: Record<string, number> = {};
        if (allIds.length > 0) {
            const rc = await db
                .select({ parentId: feedComments.parentId, count: sql<number>`count(*)` })
                .from(feedComments)
                .where(sql`${feedComments.parentId} in ${allIds}`)
                .groupBy(feedComments.parentId);
            subReplyCounts = Object.fromEntries(rc.map((r) => [r.parentId!, Number(r.count)]));
        }

        return rows.map((r) => mapComment({
            ...r,
            replyToName: r.replyToId ? (replyToNames[r.replyToId] ?? null) : null,
            replyCount: subReplyCounts[r.id] ?? 0,
        }, likedSet));
    }

    async postComment(userId: string, feedItemId: string, content: string, parentId?: string, replyToId?: string) {
        const [item] = await db
            .select({ id: feedItems.id, authorId: feedItems.authorId, title: feedItems.title })
            .from(feedItems)
            .where(eq(feedItems.id, feedItemId))
            .limit(1);
        if (!item) throw new BusinessException('内容不存在', 404);

        let replyToName: string | null = null;
        const actualReplyToId = replyToId ?? parentId ?? null;
        if (actualReplyToId) {
            const [target] = await db
                .select({ name: users.nickname })
                .from(feedComments)
                .innerJoin(users, eq(feedComments.userId, users.id))
                .where(eq(feedComments.id, actualReplyToId))
                .limit(1);
            replyToName = target?.name ?? '匿名';
        }

        const [comment] = await db
            .insert(feedComments)
            .values({
                feedItemId,
                userId,
                content,
                parentId: parentId ?? null,
                replyToId: actualReplyToId,
            })
            .returning();

        await db
            .update(feedItems)
            .set({ comments: sql`${feedItems.comments} + 1` })
            .where(eq(feedItems.id, feedItemId));

        const [user] = await db
            .select({ id: users.id, nickname: users.nickname, avatar: users.avatar })
            .from(users)
            .where(eq(users.id, userId))
            .limit(1);

        Promise.resolve().then(async () => {
            try {
                const { notify } = await import('./notification.service.js');
                const liker = user;
                const postTitle = item.title;

                if (liker && item.authorId !== userId) {
                    notify('comment', item.authorId, {
                        actorName: liker.nickname ?? '某用户',
                        actorAvatar: liker.avatar ?? undefined,
                        targetTitle: postTitle ?? undefined,
                        targetId: feedItemId,
                        targetType: 'feed',
                        content: content,
                    }).catch((err) => console.error('[Comment] 评论通知失败:', err));
                }

                if (actualReplyToId) {
                    const [replyTarget] = await db
                        .select({ userId: feedComments.userId })
                        .from(feedComments)
                        .where(eq(feedComments.id, actualReplyToId))
                        .limit(1);
                    if (replyTarget && replyTarget.userId !== userId) {
                        notify('comment', replyTarget.userId, {
                            actorName: liker.nickname ?? '某用户',
                            actorAvatar: liker.avatar ?? undefined,
                            targetTitle: postTitle ?? undefined,
                            targetId: feedItemId,
                            targetType: 'feed',
                            content: content,
                        }).catch((err) => console.error('[Comment] 回复通知失败:', err));
                    }
                }
            } catch (err) {
                console.error('[Comment] 评论通知发送失败:', err);
            }
        });

        return {
            id: comment.id,
            parentId: comment.parentId,
            replyToName,
            content: comment.content,
            likes: 0,
            liked: false,
            replyCount: 0,
            createdAt: comment.createdAt,
            user: { id: user.id, name: user.nickname ?? '匿名', avatar: user.avatar ?? '' },
        };
    }

    async toggleLike(userId: string, commentId: string) {
        const [existing] = await db
            .select({ id: feedCommentLikes.id })
            .from(feedCommentLikes)
            .where(and(eq(feedCommentLikes.userId, userId), eq(feedCommentLikes.commentId, commentId)))
            .limit(1);

        if (existing) {
            await db.delete(feedCommentLikes).where(eq(feedCommentLikes.id, existing.id));
            await db.update(feedComments)
                .set({ likes: sql`greatest(${feedComments.likes} - 1, 0)` })
                .where(eq(feedComments.id, commentId));
        } else {
            await db.insert(feedCommentLikes).values({ userId, commentId });
            await db.update(feedComments)
                .set({ likes: sql`${feedComments.likes} + 1` })
                .where(eq(feedComments.id, commentId));

            Promise.resolve().then(async () => {
                try {
                    const { notify } = await import('./notification.service.js');
                    const [likerRows, commentRows] = await Promise.all([
                        db.select({ nickname: users.nickname, avatar: users.avatar })
                            .from(users).where(eq(users.id, userId)).limit(1),
                        db.select({
                            authorId: feedComments.userId,
                            feedItemId: feedComments.feedItemId,
                        })
                            .from(feedComments)
                            .innerJoin(feedItems, eq(feedComments.feedItemId, feedItems.id))
                            .where(eq(feedComments.id, commentId))
                            .limit(1),
                    ]);
                    const liker = likerRows[0];
                    const comment = commentRows[0];
                    if (liker && comment && comment.authorId !== userId) {
                        notify('like', comment.authorId, {
                            actorName: liker.nickname ?? '某用户',
                            actorAvatar: liker.avatar ?? undefined,
                            targetId: comment.feedItemId,
                            targetType: 'feed',
                        }).catch((err) => console.error('[Comment] 评论点赞通知失败:', err));
                    }
                } catch (err) {
                    console.error('[Comment] 评论点赞通知发送失败:', err);
                }
            });
        }

        const [row] = await db
            .select({ likes: feedComments.likes })
            .from(feedComments)
            .where(eq(feedComments.id, commentId))
            .limit(1);

        if (!row) throw new BusinessException('评论不存在', 404);
        return { liked: !existing, likes: row.likes ?? 0 };
    }

    async deleteComment(commentId: string) {
        await db.update(feedComments)
            .set({ isDeleted: true })
            .where(eq(feedComments.id, commentId));
    }
};

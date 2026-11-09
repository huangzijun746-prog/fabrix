/**
 * 用户服务
 */

import { eq, and, sql, desc, or } from 'drizzle-orm';
import { db } from '../repositories/pg-client.js';
import { users, userFollows, feedItems, feedLikes, wardrobeItems, studios } from '../repositories/schema/index.js';
import { BusinessException } from '../lib/exceptions.js';
import { redis } from '../repositories/redis-client.js';
import { sendSMS } from '../model/sendSMS.js';
import { hashPassword, verifyPassword } from '../utils/password.js';

export default new class UsersService {

    async verifyCode(phone: string, type: string, inputCode: string) {
        const cacheKey = `otp_verify:${type}:${phone}`;
        const errorCountKey = `otp_errors:${type}:${phone}`;
        const errorCount = await redis.get(errorCountKey);
        if (Number(errorCount) >= 5) {
            throw new BusinessException('尝试次数过多，请重新发送验证码', 429);
        }
        const savedCode = await redis.get(cacheKey);
        if (!savedCode) {
            throw new BusinessException('验证码已过期或未获取', 400);
        }
        if (savedCode !== inputCode) {
            await redis.incr(errorCountKey);
            await redis.expire(errorCountKey, 300);
            throw new BusinessException('验证码错误', 400);
        }
        await redis.del(cacheKey, errorCountKey);
        return true;
    }


    async updateIp(uid: string, ip: string, adcode?: string | null) {
        await db.update(users)
            .set({ lastIp: ip, lastAdcode: adcode ?? undefined, updatedAt: new Date() })
            .where(eq(users.id, uid));
    }

    async login(phone: string): Promise<{ uid: string; login_type: 'login' | 'register'; role: 'user' | 'studio' | 'admin' | null }> {
        const existing = await db
            .select({ id: users.id, role: users.role })
            .from(users)
            .where(eq(users.phone, phone))
            .limit(1);

        if (existing.length > 0) {
            return { uid: existing[0].id, login_type: 'login', role: existing[0].role };
        }

        const nickname = `用户${phone.slice(-4)}`;
        const inserted = await db
            .insert(users)
            .values({ phone, nickname })
            .returning({ id: users.id, role: users.role });

        return { uid: inserted[0].id, login_type: 'register', role: inserted[0].role };
    }

    /** 存储前端生成的虚拟验证码（不发送真实短信） */
    async storeVirtualCode(phone: string, code: string) {
        const cacheKey = `otp_verify:login:${phone}`;
        await redis.set(cacheKey, code, 'EX', 300);
        await redis.del(`otp_errors:login:${phone}`);
    }

    /** 账号密码注册 */
    async registerByPassword(account: string, password: string, nickname?: string): Promise<{ uid: string; role: 'user' | 'studio' | 'admin' | null }> {
        const existing = await db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.account, account))
            .limit(1);
        if (existing.length > 0) {
            throw new BusinessException('该账号已被注册', 409);
        }

        const inserted = await db
            .insert(users)
            .values({
                account,
                passwordHash: hashPassword(password),
                nickname: nickname || account,
            })
            .returning({ id: users.id, role: users.role });

        return { uid: inserted[0].id, role: inserted[0].role };
    }

    /** 账号密码登录 */
    async loginByPassword(account: string, password: string): Promise<{ uid: string; role: 'user' | 'studio' | 'admin' | null }> {
        const rows = await db
            .select({ id: users.id, role: users.role, passwordHash: users.passwordHash })
            .from(users)
            .where(eq(users.account, account))
            .limit(1);

        if (!rows.length || !verifyPassword(password, rows[0].passwordHash)) {
            throw new BusinessException('账号或密码错误', 401);
        }

        return { uid: rows[0].id, role: rows[0].role };
    }


    async getUser(uid: string) {
        const result = await db
            .select({
                id: users.id,
                phone: users.phone,
                nickname: users.nickname,
                avatar: users.avatar,
                role: users.role,
                height: users.height,
                weight: users.weight,
                bust: users.bust,
                waist: users.waist,
                hip: users.hip,
                createdAt: users.createdAt,
            })
            .from(users)
            .where(eq(users.id, uid))
            .limit(1);
        if (!result.length) throw new BusinessException('用户不存在', 404);
        return result[0];
    }


    async updateUser(uid: string, patch: {
        nickname?: string;
        avatar?: string;
        bio?: string;
        height?: number;
        weight?: number;
        bust?: number;
        waist?: number;
        hip?: number;
    }) {
        const result = await db
            .update(users)
            .set({ ...patch, updatedAt: new Date() })
            .where(eq(users.id, uid))
            .returning({
                id: users.id,
                phone: users.phone,
                nickname: users.nickname,
                avatar: users.avatar,
                height: users.height,
                weight: users.weight,
                bust: users.bust,
                waist: users.waist,
                hip: users.hip,
            });
        if (!result.length) throw new BusinessException('用户不存在', 404);
        return result[0];
    }

    async getUserProfile(targetId: string, currentUserId: string | null) {
        const [user] = await db
            .select({
                id: users.id,
                nickname: users.nickname,
                avatar: users.avatar,
                bio: users.bio,
                createdAt: users.createdAt,
            })
            .from(users)
            .where(eq(users.id, targetId))
            .limit(1);
        if (!user) throw new BusinessException('用户不存在', 404);


        const [studioRow] = await db
            .select({ id: studios.id, name: studios.name, avatar: studios.avatar })
            .from(studios)
            .where(eq(studios.userId, targetId))
            .limit(1);

        const [[{ value: followerCount }], [{ value: followingCount }]] = await Promise.all([
            db.select({ value: sql<number>`count(*)` }).from(userFollows).where(eq(userFollows.followingId, targetId)),
            db.select({ value: sql<number>`count(*)` }).from(userFollows).where(eq(userFollows.followerId, targetId)),
        ]);


        const authorFilter = studioRow
            ? or(eq(feedItems.authorId, targetId), eq(feedItems.authorId, studioRow.id))
            : eq(feedItems.authorId, targetId);

        const [{ value: totalLikes }] = await db
            .select({ value: sql<number>`coalesce(sum(${feedItems.likes}), 0)` })
            .from(feedItems)
            .where(authorFilter!);

        let followed = false;
        if (currentUserId) {
            const [row] = await db
                .select({ id: userFollows.id })
                .from(userFollows)
                .where(and(eq(userFollows.followerId, currentUserId), eq(userFollows.followingId, targetId)))
                .limit(1);
            followed = !!row;
        }


        const posts = await db
            .select({
                id: feedItems.id, image: feedItems.image, images: feedItems.images,
                tag: feedItems.tag, title: feedItems.title, desc: feedItems.desc,
                topics: feedItems.topics, likes: feedItems.likes, comments: feedItems.comments,
                collects: feedItems.collects, views: feedItems.views, publishedAt: feedItems.publishedAt,
                authorId: feedItems.authorId,
            })
            .from(feedItems)
            .where(and(
                eq(feedItems.authorId, targetId),
                eq(feedItems.hidden, false),
                eq(feedItems.isDeleted, false),
            ))
            .orderBy(desc(feedItems.publishedAt));

        let likedSet = new Set<string>();
        if (currentUserId && posts.length > 0) {
            const ids = posts.map((p) => p.id);
            const liked = await db
                .select({ feedItemId: feedLikes.feedItemId })
                .from(feedLikes)
                .where(and(eq(feedLikes.userId, currentUserId), sql`${feedLikes.feedItemId} in ${ids}`));
            likedSet = new Set(liked.map((r) => r.feedItemId));
        }

        return {
            user: {
                ...user,
                followerCount: Number(followerCount),
                followingCount: Number(followingCount),
                totalLikes: Number(totalLikes),
                followed,
                studioInfo: studioRow ? { id: studioRow.id, name: studioRow.name, avatar: studioRow.avatar } : null,
            },
            posts: posts.map((p) => {
                const isStudioPost = studioRow && p.authorId === studioRow.id;
                return {
                    ...p,
                    liked: likedSet.has(p.id),
                    author: {
                        id: p.authorId,
                        name: isStudioPost ? (studioRow.name ?? '匿名') : (user.nickname ?? '匿名'),
                        avatar: isStudioPost ? (studioRow.avatar ?? '') : (user.avatar ?? ''),
                        isStudio: !!isStudioPost,
                    },
                };
            }),
        };
    }

    async getFollowingList(userId: string) {
        const rows = await db
            .select({
                id: users.id,
                nickname: users.nickname,
                avatar: users.avatar,
                bio: users.bio,
            })
            .from(userFollows)
            .innerJoin(users, eq(users.id, userFollows.followingId))
            .where(eq(userFollows.followerId, userId))
            .orderBy(desc(userFollows.createdAt));
        return rows;
    }

    async getFollowerList(userId: string) {
        const rows = await db
            .select({
                id: users.id,
                nickname: users.nickname,
                avatar: users.avatar,
                bio: users.bio,
            })
            .from(userFollows)
            .innerJoin(users, eq(users.id, userFollows.followerId))
            .where(eq(userFollows.followingId, userId))
            .orderBy(desc(userFollows.createdAt));
        return rows;
    }

    async toggleFollow(followerId: string, followingId: string) {
        if (followerId === followingId) throw new BusinessException('不能关注自己', 400);

        const [existing] = await db
            .select({ id: userFollows.id })
            .from(userFollows)
            .where(and(eq(userFollows.followerId, followerId), eq(userFollows.followingId, followingId)))
            .limit(1);

        if (existing) {
            await db.delete(userFollows).where(eq(userFollows.id, existing.id));
        } else {
            await db.insert(userFollows).values({ followerId, followingId });


            Promise.resolve().then(async () => {
                try {
                    const { notify } = await import('./notification.service.js');
                    const [followerRows] = await Promise.all([
                        db.select({ nickname: users.nickname, avatar: users.avatar })
                            .from(users).where(eq(users.id, followerId)).limit(1),
                    ]);
                    const follower = followerRows[0];
                    if (follower) {
                        notify('follow', followingId, {
                            actorName: follower.nickname ?? '某用户',
                            actorAvatar: follower.avatar ?? undefined,
                            targetId: followerId,
                            targetType: 'user',
                        }).catch((err) => console.error('[User] 关注通知失败:', err));
                    }
                } catch (err) {
                    console.error('[User] 关注通知发送失败:', err);
                }
            });

        }
        return { followed: !existing };
    }

    async getMyStats(userId: string) {

        const [studioRow] = await db
            .select({ id: studios.id })
            .from(studios)
            .where(eq(studios.userId, userId))
            .limit(1);

        const authorFilter = studioRow
            ? or(eq(feedItems.authorId, userId), eq(feedItems.authorId, studioRow.id))
            : eq(feedItems.authorId, userId);

        const [[{ value: wardrobeCount }], [{ value: followerCount }], [{ value: followingCount }], [{ value: totalLikes }], [{ value: postCount }]] = await Promise.all([
            db.select({ value: sql<number>`count(*)` }).from(wardrobeItems).where(eq(wardrobeItems.userId, userId)),
            db.select({ value: sql<number>`count(*)` }).from(userFollows).where(eq(userFollows.followingId, userId)),
            db.select({ value: sql<number>`count(*)` }).from(userFollows).where(eq(userFollows.followerId, userId)),
            db.select({ value: sql<number>`coalesce(sum(${feedItems.likes}), 0)` }).from(feedItems).where(authorFilter!),
            db.select({ value: sql<number>`count(*)` }).from(feedItems).where(authorFilter!),
        ]);
        return {
            wardrobeCount: Number(wardrobeCount),
            followerCount: Number(followerCount),
            followingCount: Number(followingCount),
            totalLikes: Number(totalLikes),
            postCount: Number(postCount),
        };
    }

    async sendCode(phone: string, code: string): Promise<{ code: number; msg: string; state: boolean; }> {
        const user_name = '衣见倾心';
        const content = `【翎氪科技赣州】${user_name}，您的验证码是${code}。如非本人操作，请忽略本短信`;
        const result = await new Promise((resolve, reject) => {
            sendSMS(phone, content, (err, result) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(result);
                }
            });
        });
        if (result == 0) {
            return { code: 200, msg: '已发送验证码', state: true };
        } else {
            if (result == 51) {
                return { code: 400, msg: '手机号码格式错误，请检查后重试', state: false };
            }
            return { code: 503, msg: `短信服务暂时不可用，请稍后重试`, state: false };
        }
    }
};

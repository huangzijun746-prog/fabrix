/**
 * 风格流服务
 */
import { eq, desc, sql, and, or } from 'drizzle-orm';
import { db } from '../repositories/pg-client.js';
import { feedItems, feedLikes, feedCollects, users, userFollows, studios } from '../repositories/schema/index.js';
import { redis } from '../repositories/redis-client.js';
import { BusinessException } from '../lib/exceptions.js';
import UsersService from './users.service.js';
import crypto from 'crypto';

const VIEWERS_KEY = (itemId: string) => `feed:viewers:${itemId}`;
const VIEWS_CACHE_KEY = (itemId: string) => `feed:views:${itemId}`;

export default new class FeedService {

    async getFeedItems(params: { page?: number; pageSize?: number; tab?: string } = {}, userId?: string | null) {
        const { page = 1, pageSize = 20 } = params;
        const offset = (page - 1) * pageSize;

        const visibleFilter = and(
            eq(feedItems.isDeleted, false),
            eq(feedItems.hidden, false)
        );

        const rows = await db
            .select({
                id: feedItems.id, image: feedItems.image, images: feedItems.images,
                tag: feedItems.tag, title: feedItems.title, desc: feedItems.desc,
                topics: feedItems.topics, likes: feedItems.likes, comments: feedItems.comments,
                collects: feedItems.collects, views: feedItems.views,
                publishedAt: feedItems.publishedAt,
                authorId: feedItems.authorId,
                authorName: users.nickname, authorAvatar: users.avatar,
                studioName: studios.name, studioAvatar: studios.avatar,
            })
            .from(feedItems)
            .leftJoin(users, eq(feedItems.authorId, users.id))
            .leftJoin(studios, eq(feedItems.authorId, studios.id))
            .where(visibleFilter)
            .orderBy(desc(feedItems.publishedAt))
            .limit(pageSize)
            .offset(offset);

        const [{ value: total }] = await db
            .select({ value: sql<number>`count(*)` })
            .from(feedItems)
            .where(visibleFilter);

        let likedSet = new Set<string>();
        let collectedSet = new Set<string>();
        if (userId && rows.length > 0) {
            const ids = rows.map((r) => r.id);
            const [liked, collected] = await Promise.all([
                db.select({ feedItemId: feedLikes.feedItemId }).from(feedLikes)
                    .where(and(eq(feedLikes.userId, userId), sql`${feedLikes.feedItemId} in ${ids}`)),
                db.select({ feedItemId: feedCollects.feedItemId }).from(feedCollects)
                    .where(and(eq(feedCollects.userId, userId), sql`${feedCollects.feedItemId} in ${ids}`)),
            ]);
            likedSet = new Set(liked.map((r) => r.feedItemId));
            collectedSet = new Set(collected.map((r) => r.feedItemId));
        }

        // 从 Redis 批量读取浏览量（cache miss 时回填 DB）
        const viewCounts = await this.getViewCounts(rows.map((r) => r.id));

        const items = rows.map((r) => ({
            id: r.id, image: r.image, images: r.images, tag: r.tag,
            title: r.title, desc: r.desc, topics: r.topics,
            likes: r.likes, comments: r.comments, collects: r.collects,
            views: viewCounts.get(r.id) ?? Number(r.views), publishedAt: r.publishedAt,
            liked: likedSet.has(r.id), collected: collectedSet.has(r.id),
            author: {
                id: r.authorId,
                name: r.authorName ?? r.studioName ?? '匿名',
                avatar: r.authorAvatar ?? r.studioAvatar ?? '',
                isStudio: !!r.studioName,
            },
        }));

        return { items, total: Number(total), page, pageSize, hasMore: offset + rows.length < Number(total) };
    }

    async getFeedDetail(id: string, userId?: string | null) {
        const [row] = await db
            .select({
                id: feedItems.id, image: feedItems.image, images: feedItems.images,
                tag: feedItems.tag, title: feedItems.title, desc: feedItems.desc,
                topics: feedItems.topics, likes: feedItems.likes, comments: feedItems.comments,
                collects: feedItems.collects, views: feedItems.views,
                publishedAt: feedItems.publishedAt,
                hidden: feedItems.hidden, isDeleted: feedItems.isDeleted,
                authorId: feedItems.authorId,
                authorName: users.nickname, authorAvatar: users.avatar,
                studioName: studios.name, studioAvatar: studios.avatar,
                studioUserId: studios.userId,
            })
            .from(feedItems)
            .leftJoin(users, eq(feedItems.authorId, users.id))
            .leftJoin(studios, eq(feedItems.authorId, studios.id))
            .where(eq(feedItems.id, id))
            .limit(1);

        if (!row) throw new BusinessException('内容不存在', 404);

        const isAuthor = row.authorId === userId || row.studioUserId === userId;
        if ((row.hidden || row.isDeleted) && !isAuthor) {
            throw new BusinessException('内容不存在', 404);
        }

        const views = await this.getViewCount(row.id);

        let liked = false;
        let collected = false;
        let followed = false;
        if (userId) {
            const [likeRow, collectRow, followRow] = await Promise.all([
                db.select({ id: feedLikes.id }).from(feedLikes)
                    .where(and(eq(feedLikes.userId, userId), eq(feedLikes.feedItemId, id))).limit(1),
                db.select({ id: feedCollects.id }).from(feedCollects)
                    .where(and(eq(feedCollects.userId, userId), eq(feedCollects.feedItemId, id))).limit(1),
                db.select({ id: userFollows.id }).from(userFollows)
                    .where(and(eq(userFollows.followerId, userId), eq(userFollows.followingId, row.authorId))).limit(1),
            ]);
            liked = !!likeRow.length;
            collected = !!collectRow.length;
            followed = !!followRow.length;
        }

        return {
            id: row.id, image: row.image, images: row.images, tag: row.tag,
            title: row.title, desc: row.desc, topics: row.topics,
            likes: row.likes, comments: row.comments, collects: row.collects,
            views: views, publishedAt: row.publishedAt, liked, collected,
            author: {
                id: row.authorId,
                name: row.authorName ?? row.studioName ?? '匿名',
                avatar: row.authorAvatar ?? row.studioAvatar ?? '',
                isStudio: !!row.studioName,
                followed,
            },
        };
    }

    async toggleLikeFeedItem(userId: string, feedItemId: string) {
        const [existing] = await db
            .select({ id: feedLikes.id })
            .from(feedLikes)
            .where(and(eq(feedLikes.userId, userId), eq(feedLikes.feedItemId, feedItemId)))
            .limit(1);

        if (existing) {
            await db.delete(feedLikes).where(eq(feedLikes.id, existing.id));
            await db.update(feedItems)
                .set({ likes: sql`greatest(${feedItems.likes} - 1, 0)` })
                .where(eq(feedItems.id, feedItemId));
        } else {
            await db.insert(feedLikes).values({ userId, feedItemId });
            await db.update(feedItems)
                .set({ likes: sql`${feedItems.likes} + 1` })
                .where(eq(feedItems.id, feedItemId));

            Promise.resolve().then(async () => {
                try {
                    const { notify } = await import('./notification.service.js');
                    const [likerRows, postRows] = await Promise.all([
                        db.select({ nickname: users.nickname, avatar: users.avatar })
                            .from(users).where(eq(users.id, userId)).limit(1),
                        db.select({ authorId: feedItems.authorId, title: feedItems.title })
                            .from(feedItems).where(eq(feedItems.id, feedItemId)).limit(1),
                    ]);
                    const liker = likerRows[0];
                    const post = postRows[0];
                    if (liker && post && post.authorId !== userId) {
                        notify('like', post.authorId, {
                            actorName: liker.nickname ?? '某用户',
                            actorAvatar: liker.avatar ?? undefined,
                            targetTitle: post.title ?? undefined,
                            targetId: feedItemId,
                            targetType: 'feed',
                        }).catch((err) => console.error('[Feed] 点赞通知失败:', err));
                    }
                } catch (err) {
                    console.error('[Feed] 点赞通知发送失败:', err);
                }
            });
        }

        const [row] = await db.select({ likes: feedItems.likes }).from(feedItems).where(eq(feedItems.id, feedItemId)).limit(1);
        await redis.del(`feed:item:${feedItemId}`);
        return { liked: !existing, likes: row?.likes ?? 0 };
    }

    async toggleCollectFeedItem(userId: string, feedItemId: string) {
        const [existing] = await db
            .select({ id: feedCollects.id })
            .from(feedCollects)
            .where(and(eq(feedCollects.userId, userId), eq(feedCollects.feedItemId, feedItemId)))
            .limit(1);

        if (existing) {
            await db.delete(feedCollects).where(eq(feedCollects.id, existing.id));
            await db.update(feedItems)
                .set({ collects: sql`greatest(${feedItems.collects} - 1, 0)` })
                .where(eq(feedItems.id, feedItemId));
        } else {
            await db.insert(feedCollects).values({ userId, feedItemId });
            await db.update(feedItems)
                .set({ collects: sql`${feedItems.collects} + 1` })
                .where(eq(feedItems.id, feedItemId));
        }

        const [row] = await db.select({ collects: feedItems.collects }).from(feedItems).where(eq(feedItems.id, feedItemId)).limit(1);
        return { collected: !existing, collects: row?.collects ?? 0 };
    }

    async getCollectedPosts(userId: string) {
        const rows = await db
            .select({
                id: feedItems.id, image: feedItems.image, images: feedItems.images,
                tag: feedItems.tag, title: feedItems.title, desc: feedItems.desc,
                topics: feedItems.topics, likes: feedItems.likes, comments: feedItems.comments,
                collects: feedItems.collects, views: feedItems.views,
                publishedAt: feedItems.publishedAt,
                authorId: users.id, authorName: users.nickname, authorAvatar: users.avatar,
            })
            .from(feedCollects)
            .innerJoin(feedItems, eq(feedCollects.feedItemId, feedItems.id))
            .innerJoin(users, eq(feedItems.authorId, users.id))
            .where(and(eq(feedCollects.userId, userId), eq(feedItems.isDeleted, false)))
            .orderBy(desc(feedCollects.createdAt));

        const viewCounts = await this.getViewCounts(rows.map((r) => r.id));

        return rows.map((r) => ({
            id: r.id, image: r.image, images: r.images, tag: r.tag,
            title: r.title, desc: r.desc, topics: r.topics,
            likes: r.likes, comments: r.comments, collects: r.collects,
            views: viewCounts.get(r.id) ?? Number(r.views), publishedAt: r.publishedAt,
            author: { id: r.authorId, name: r.authorName ?? '匿名', avatar: r.authorAvatar ?? '' },
        }));
    }

    async incrementViews(feedItemId: string, viewerId: string | null, clientIp?: string) {
        let viewer: string;
        if (viewerId) {
            viewer = viewerId;
        } else if (clientIp) {
            viewer = crypto.createHash('sha256').update(clientIp).digest('hex').slice(0, 16);
        } else {
            return;
        }

        let counted = false;
        try {
            const alreadyViewed = await redis.sismember(VIEWERS_KEY(feedItemId), viewer);
            if (alreadyViewed) return;

            await Promise.all([
                redis.sadd(VIEWERS_KEY(feedItemId), viewer),
                redis.incr(VIEWS_CACHE_KEY(feedItemId)),
            ]);
            counted = true;
        } catch {

        }

        db.update(feedItems)
            .set({ views: sql`COALESCE(views, 0) + 1` })
            .where(eq(feedItems.id, feedItemId))
            .catch(() => { });
    }

    async getViewCounts(itemIds: string[]): Promise<Map<string, number>> {
        const result = new Map<string, number>();
        if (itemIds.length === 0) return result;

        try {
            const pipeline = redis.pipeline();
            for (const id of itemIds) {
                pipeline.get(VIEWS_CACHE_KEY(id));
            }
            const cached = await pipeline.exec();

            const missIds: string[] = [];
            for (let i = 0; i < itemIds.length; i++) {
                const val = cached?.[i]?.[1] as string | null;
                if (val !== null && val !== undefined) {
                    result.set(itemIds[i], parseInt(val, 10));
                } else {
                    missIds.push(itemIds[i]);
                }
            }

            if (missIds.length > 0) {
                const rows = await db
                    .select({ id: feedItems.id, views: feedItems.views })
                    .from(feedItems)
                    .where(sql`${feedItems.id} in ${missIds}`);

                const fillPipeline = redis.pipeline();
                for (const row of rows) {
                    const count = Number(row.views ?? 0);
                    result.set(row.id, count);
                    fillPipeline.set(VIEWS_CACHE_KEY(row.id), String(count), 'EX', 86400 * 7);
                }
                fillPipeline.exec().catch(() => { });
            }
        } catch {

            const rows = await db
                .select({ id: feedItems.id, views: feedItems.views })
                .from(feedItems)
                .where(sql`${feedItems.id} in ${itemIds}`);
            for (const row of rows) {
                result.set(row.id, Number(row.views ?? 0));
            }
        }

        return result;
    }

    async getViewCount(itemId: string): Promise<number> {
        const counts = await this.getViewCounts([itemId]);
        return counts.get(itemId) ?? 0;
    }

    private async getAdcodeByIp(ip: string): Promise<string | null> {
        const key = process.env.AMAP_KEY;
        if (!key) return null;

        const ipCacheKey = `feed:ip2adcode:${ip}`;
        const cached = await redis.get(ipCacheKey);
        if (cached) return cached;

        try {
            const res = await fetch(
                `https://restapi.amap.com/v5/ip/location?key=${key}&ip=${ip}&type=4`
            );
            const json = await res.json() as {
                status: string;
                adcode?: string;
                city?: string;
            };
            if (json.status === '1' && json.adcode) {
                await redis.set(ipCacheKey, json.adcode, 'EX', 60 * 60 * 24);
                return json.adcode;
            }
        } catch {  }
        return null;
    }

    private async getAdcodeByLatLng(lat: number, lng: number): Promise<string | null> {
        const key = process.env.AMAP_KEY;
        if (!key) return null;

        const cacheKey = `feed:latlng2adcode:${lat.toFixed(2)}_${lng.toFixed(2)}`;
        const cached = await redis.get(cacheKey);
        if (cached) return cached;

        try {
            const res = await fetch(
                `https://restapi.amap.com/v3/geocode/regeo?key=${key}&location=${lng},${lat}&extensions=base&output=JSON`
            );
            const json = await res.json() as {
                status: string;
                regeocode?: {
                    addressComponent?: {
                        adcode?: string;
                        city?: string | string[];
                        province?: string;
                    };
                };
            };
            if (json.status === '1' && json.regeocode?.addressComponent?.adcode) {
                const adcode = json.regeocode.addressComponent.adcode;
                await redis.set(cacheKey, adcode, 'EX', 60 * 60 * 24 * 7);
                return adcode;
            }
        } catch {  }
        return null;
    }

    async getWeather(opts?: {
        clientIp?: string;
        userId?: string | null;
        lat?: number;
        lng?: number;
    }) {
        const key = process.env.AMAP_KEY;
        if (!key) {
            return { temp: '--', condition: '未配置天气服务', city: '--', humidity: '--', wind: '--' };
        }

        const { clientIp, userId, lat, lng } = opts ?? {};

        let adcode: string | null = null;
        let locMethod = 'default';
        if (lat != null && lng != null && isFinite(lat) && isFinite(lng)) {
            adcode = await this.getAdcodeByLatLng(lat, lng);
            if (adcode) locMethod = 'gps';
        }
        if (!adcode && clientIp) {
            adcode = await this.getAdcodeByIp(clientIp);
            if (adcode) locMethod = 'ip';
        }
        adcode = adcode ?? '310000';

        console.log(`[weather] method=${locMethod} adcode=${adcode} lat=${lat} lng=${lng} ip=${clientIp}`);

        if (userId && clientIp) {
            UsersService.updateIp(userId, clientIp, adcode !== '310000' ? adcode : undefined).catch(() => { });
        }
        const weatherCacheKey = `feed:weather:${adcode}`;
        const cached = await redis.get(weatherCacheKey);
        if (cached) return JSON.parse(cached);

        try {
            const res = await fetch(
                `https://restapi.amap.com/v3/weather/weatherInfo?key=${key}&city=${adcode}&extensions=base&output=JSON`
            );
            const json = await res.json() as {
                status: string;
                lives?: {
                    province: string; city: string; weather: string;
                    temperature: string; winddirection: string; windpower: string; humidity: string;
                }[];
            };

            if (json.status !== '1' || !json.lives?.length) {
                return { temp: '--', condition: '获取失败', city: '--', humidity: '--', wind: '--' };
            }

            const live = json.lives[0];
            const data = {
                temp: `${live.temperature}°C`,
                condition: live.weather,
                city: live.city,
                humidity: `${live.humidity}%`,
                wind: `${live.winddirection}风 ${live.windpower} 级`,
            };
            await redis.set(weatherCacheKey, JSON.stringify(data), 'EX', 60 * 60 * 2);
            return data;
        } catch {
            return { temp: '--', condition: '网络错误', city: '--', humidity: '--', wind: '--' };
        }
    }

    async createFeedItem(userId: string, body: {
        images: string[];
        title: string;
        desc?: string;
        topics?: string[];
        tag?: string;
    }) {
        const [item] = await db
            .insert(feedItems)
            .values({
                authorId: userId,
                image: body.images[0],
                images: body.images,
                title: body.title,
                desc: body.desc,
                topics: body.topics ?? [],
                tag: body.tag ?? '社区穿搭',
                publishedAt: new Date(),
            })
            .returning();

        Promise.resolve().then(async () => {
            try {
                const { notify } = await import('./notification.service.js');

                const authorRows = await db
                    .select({ nickname: users.nickname, avatar: users.avatar })
                    .from(users).where(eq(users.id, userId)).limit(1);
                const author = authorRows[0];

                if (!author) return;

                const followers = await db
                    .select({ followerId: userFollows.followerId })
                    .from(userFollows)
                    .where(eq(userFollows.followingId, userId));

                for (const f of followers) {
                    if (f.followerId === userId) continue;
                    notify('new_post', f.followerId, {
                        actorName: author.nickname ?? '某用户',
                        actorAvatar: author.avatar ?? undefined,
                        targetTitle: item.title ?? undefined,
                        targetId: item.id,
                        targetType: 'feed',
                    }).catch((err) => console.error('[Feed] 新帖通知失败:', err));
                }
            } catch (err) {
                console.error('[Feed] 新帖通知发送失败:', err);
            }
        });
        return item;
    }

    async getMyFeedItems(userId: string): Promise<{
        items: {
            id: string;
            image: string;
            images: string[];
            tag: string;
            title: string;
            desc: string | null;
            topics: string[];
            likes: number;
            comments: number;
            collects: number;
            views: number;
            hidden: boolean;
            isDeleted: boolean;
            publishedAt: Date;
        }[];
        totalLikes: number;
        totalViews: number;
    }> {

        const [studioRow] = await db
            .select({ id: studios.id })
            .from(studios)
            .where(eq(studios.userId, userId))
            .limit(1);

        const authorFilter = studioRow
            ? or(eq(feedItems.authorId, userId), eq(feedItems.authorId, studioRow.id))
            : eq(feedItems.authorId, userId);

        const rows = await db
            .select({
                id: feedItems.id,
                image: feedItems.image,
                images: feedItems.images,
                tag: feedItems.tag,
                title: feedItems.title,
                desc: feedItems.desc,
                topics: feedItems.topics,
                likes: feedItems.likes,
                comments: feedItems.comments,
                collects: feedItems.collects,
                views: feedItems.views,
                hidden: feedItems.hidden,
                isDeleted: feedItems.isDeleted,
                publishedAt: feedItems.publishedAt,
            })
            .from(feedItems)
            .where(and(authorFilter!, eq(feedItems.isDeleted, false)))
            .orderBy(desc(feedItems.publishedAt));

        const totalLikes = rows.reduce((sum, r) => sum + Number(r.likes ?? 0), 0);
        const totalViews = rows.reduce((sum, r) => sum + Number(r.views ?? 0), 0);

        return { items: rows as any, totalLikes, totalViews };
    }

    async deleteFeedItem(feedItemId: string, userId: string): Promise<void> {
        const [item] = await db
            .select({ authorId: feedItems.authorId })
            .from(feedItems)
            .where(eq(feedItems.id, feedItemId))
            .limit(1);

        if (!item) throw new BusinessException('帖子不存在', 404);

        const canDelete = await this.isAuthorOrStudioOwner(item.authorId, userId);
        if (!canDelete) throw new BusinessException('无权操作', 403);

        await db
            .update(feedItems)
            .set({ isDeleted: true })
            .where(eq(feedItems.id, feedItemId));
    }

    async toggleHideFeedItem(feedItemId: string, userId: string): Promise<{ hidden: boolean }> {
        const [item] = await db
            .select({ authorId: feedItems.authorId, hidden: feedItems.hidden })
            .from(feedItems)
            .where(eq(feedItems.id, feedItemId))
            .limit(1);

        if (!item) throw new BusinessException('帖子不存在', 404);

        const canToggle = await this.isAuthorOrStudioOwner(item.authorId, userId);
        if (!canToggle) throw new BusinessException('无权操作', 403);

        const newHidden = !item.hidden;
        await db
            .update(feedItems)
            .set({ hidden: newHidden })
            .where(eq(feedItems.id, feedItemId));

        return { hidden: newHidden };
    }

    private async isAuthorOrStudioOwner(authorId: string, userId: string): Promise<boolean> {
        if (authorId === userId) return true;
        
        const [studio] = await db
            .select({ id: studios.id })
            .from(studios)
            .where(and(eq(studios.id, authorId), eq(studios.userId, userId)))
            .limit(1);
        return !!studio;
    }
};

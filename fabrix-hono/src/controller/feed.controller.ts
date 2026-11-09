/**
 * 风格流 控制器
 */
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import type { Context, Next } from 'hono';
import FeedService from '../services/feed.service.js';
import FeedCommentService from '../services/feed-comment.service.js';
import ScheduleService from '../services/schedule.service.js';
import { tokenManager } from '../middlewares/tokenManager.js';

const feedRouter = new Hono();

const PaginationSchema = z.object({
    page: z.coerce.number().int().positive().optional(),
    pageSize: z.coerce.number().int().positive().max(50).optional(),
    tab: z.string().optional(),
});

const CommentSchema = z.object({
    content: z.string().min(1).max(500),
    parentId: z.string().uuid().optional(),
    replyToId: z.string().uuid().optional(),
});

const CreateFeedItemSchema = z.object({
    images: z.array(z.string().url()).min(1).max(9),
    title: z.string().min(1).max(200),
    desc: z.string().max(1000).optional(),
    topics: z.array(z.string()).max(10).optional(),
    tag: z.enum(['AI 生成', 'AI 风格迁移', '社区穿搭']).default('社区穿搭'),
});

function optionalAuth() {
    return async (c: Context, next: Next) => {
        const authHeader = c.req.header('authorization');
        const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
        if (token) {
            try {
                const { verify } = await import('hono/jwt');
                const decoded = await verify(token, process.env.JWT_SECRET!, 'HS256');
                const payload = tokenManager.decryptPayload(decoded.data as string);
                c.set('jwtPayload', payload);
            } catch { /* not logged in, proceed */ }
        }
        await next();
    };
}

function getUid(c: Context): string {
    return (c.get('jwtPayload') as any).uid;
}

function getOptionalUid(c: Context): string | null {
    return (c.get('jwtPayload') as any)?.uid ?? null;
}

feedRouter.get('/items', optionalAuth(), zValidator('query', PaginationSchema), async (c) => {
    const data = await FeedService.getFeedItems(c.req.valid('query'), getOptionalUid(c));
    return c.resOk(data, '获取风格流成功');
});

feedRouter.get('/items/:id', optionalAuth(), async (c) => {
    const data = await FeedService.getFeedDetail(c.req.param('id'), getOptionalUid(c));
    return c.resOk(data, '获取详情成功');
});

feedRouter.post('/items/:id/view', optionalAuth(), async (c) => {
    const clientIp = c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
        || c.req.header('x-real-ip')
        || undefined;
    await FeedService.incrementViews(c.req.param('id'), getOptionalUid(c), clientIp);
    return c.resOk(null, '浏览量已记录');
});

feedRouter.post('/items/:id/like', tokenManager.authenticate(), async (c) => {
    const data = await FeedService.toggleLikeFeedItem(getUid(c), c.req.param('id'));
    return c.resOk(data, data.liked ? '点赞成功' : '取消点赞');
});

feedRouter.post('/items/:id/collect', tokenManager.authenticate(), async (c) => {
    const data = await FeedService.toggleCollectFeedItem(getUid(c), c.req.param('id'));
    return c.resOk(data, data.collected ? '收藏成功' : '取消收藏');
});

feedRouter.get('/collections', tokenManager.authenticate(), async (c) => {
    const data = await FeedService.getCollectedPosts(getUid(c));
    return c.resOk(data, '获取收藏列表成功');
});

feedRouter.post('/items', tokenManager.authenticate(), zValidator('json', CreateFeedItemSchema), async (c) => {
    const uid = getUid(c);
    const body = c.req.valid('json');
    const data = await FeedService.createFeedItem(uid, body);
    return c.resOk(data, '发布成功');
});

feedRouter.get('/my-posts', tokenManager.authenticate(), async (c) => {
    const data = await FeedService.getMyFeedItems(getUid(c));
    return c.resOk(data, '获取成功');
});

feedRouter.delete('/items/:id', tokenManager.authenticate(), async (c) => {
    await FeedService.deleteFeedItem(c.req.param('id'), getUid(c));
    return c.resOk(null, '删除成功');
});

feedRouter.patch('/items/:id/hide', tokenManager.authenticate(), async (c) => {
    const data = await FeedService.toggleHideFeedItem(c.req.param('id'), getUid(c));
    return c.resOk(data, data.hidden ? '已隐藏' : '已取消隐藏');
});

feedRouter.get('/items/:id/comments', optionalAuth(), zValidator('query', PaginationSchema.omit({ tab: true })), async (c) => {
    const data = await FeedCommentService.getComments(c.req.param('id'), getOptionalUid(c), c.req.valid('query'));
    return c.resOk(data, '获取评论成功');
});

feedRouter.post('/items/:id/comments', tokenManager.authenticate(), zValidator('json', CommentSchema), async (c) => {
    const { content, parentId, replyToId } = c.req.valid('json');
    const data = await FeedCommentService.postComment(getUid(c), c.req.param('id'), content, parentId, replyToId);
    return c.resOk(data, '评论成功');
});

feedRouter.get('/comments/:commentId/replies', optionalAuth(), async (c) => {
    const data = await FeedCommentService.getReplies(c.req.param('commentId'), getOptionalUid(c));
    return c.resOk(data, '获取回复成功');
});

feedRouter.post('/comments/:commentId/like', tokenManager.authenticate(), async (c) => {
    const data = await FeedCommentService.toggleLike(getUid(c), c.req.param('commentId'));
    return c.resOk(data, data.liked ? '点赞成功' : '取消点赞');
});

feedRouter.get('/weather', optionalAuth(), async (c) => {
    const clientIp = c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
        || c.req.header('x-real-ip')
        || undefined;
    const uid = getOptionalUid(c);
    const latStr = c.req.query('lat');
    const lngStr = c.req.query('lng');
    const lat = latStr ? parseFloat(latStr) : undefined;
    const lng = lngStr ? parseFloat(lngStr) : undefined;
    const data = await FeedService.getWeather({ clientIp, userId: uid, lat, lng });
    return c.resOk(data, '获取天气成功');
});

const ScheduleSchema = z.object({
    title: z.string().min(1).max(200),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    type: z.enum(['work', 'social', 'personal']).optional(),
    note: z.string().max(500).optional(),
});

feedRouter.get('/schedule', tokenManager.authenticate(), async (c) => {
    const data = await ScheduleService.getUpcomingSchedule(getUid(c));
    return c.resOk(data, '获取日程成功');
});

feedRouter.get('/schedules', tokenManager.authenticate(), async (c) => {
    const date = c.req.query('date');
    const data = await ScheduleService.getSchedules(getUid(c), date);
    return c.resOk(data, '获取日程成功');
});

feedRouter.post('/schedule', tokenManager.authenticate(), zValidator('json', ScheduleSchema), async (c) => {
    const data = await ScheduleService.createSchedule(getUid(c), c.req.valid('json'));
    return c.resOk(data, '创建日程成功');
});

feedRouter.put('/schedule/:id', tokenManager.authenticate(), zValidator('json', ScheduleSchema.partial()), async (c) => {
    const data = await ScheduleService.updateSchedule(getUid(c), c.req.param('id'), c.req.valid('json'));
    return c.resOk(data, '更新日程成功');
});

feedRouter.delete('/schedule/:id', tokenManager.authenticate(), async (c) => {
    await ScheduleService.deleteSchedule(getUid(c), c.req.param('id'));
    return c.resOk(null, '删除日程成功');
});

export default feedRouter;

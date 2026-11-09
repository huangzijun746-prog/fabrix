/**
 * IP 访问限制中间件
 */
import type { MiddlewareHandler } from 'hono';
import { redis } from '../repositories/redis-client.js';
import { BusinessException } from '../lib/exceptions.js';
// import date from '../lib/dayjs.js';

interface RateLimitConfig {
    windowMs: number;   // 统计窗口时间（毫秒）
    maxRequests: number; // 窗口内最大请求次数
    banTime: number;    // 达到限制后的封禁时长（秒）
}

export const ipLimitHandler = (config: RateLimitConfig): MiddlewareHandler => async (c, next) => {
    const forwarded = c.req.header('x-forwarded-for');
    const realIp = c.req.header('x-real-ip');
    const via = c.req.header('via');
    let ip = forwarded ? forwarded.split(',')[0].trim() : '';
    if (!ip && realIp) {
        ip = realIp as string;
    }
    if (!ip && via) {
        ip = via.split(',')[0].trim();
    }
    if (!ip) {
        ip = c.req.raw.headers.get('cf-connecting-ip') ||
            c.req.raw.headers.get('x-real-ip') ||
            c.req.raw.headers.get('x-cluster-client-ip') ||
            c.env?.ip ||
            '127.0.0.1';
    }
    const path = c.req.path;
    c.set('clientIP', ip);
    const blacklistKey = `ip:blacklist:${ip}:${path}`;
    const counterKey = `ip:count:${ip}:${path}`;
    const isBanned = await redis.get(blacklistKey);
    if (isBanned) {
        throw new BusinessException('请求过于频繁，请稍后再试', 403);
    }
    const [count] = await redis.multi()
        .incr(counterKey)
        .expire(counterKey, Math.ceil(config.windowMs / 1000))
        .exec() as [[Error | null, number], any];
    const currentCount = count[1];
    if (currentCount > config.maxRequests) {
        await redis.set(blacklistKey, '1', 'EX', config.banTime);
        await redis.del(counterKey);
        const reportData = {
            ip,
            path,
            count: currentCount,
            msg: `此IP在路径 ${path} 请求过于频繁，已被临时封禁`,
        };
        throw new BusinessException('请求过于频繁，请稍后再试', 403, 'report', reportData);
    }

    await next();
};
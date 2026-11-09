/**
 * 用户 控制器
 */
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { randomInt } from 'crypto';
import type { Context, Next } from 'hono';

import { OTPUserSchema, CreateUserSchema, UpdateUserSchema, VirtualCodeSchema, RegisterSchema, PasswordLoginSchema } from '../schemas/user.schema.js';
import { BusinessException } from '../lib/exceptions.js';
import { tokenManager } from '../middlewares/tokenManager.js';
import timeVerification from '../utils/timeVerification.js';
import UsersService from '../services/users.service.js';
import { redis } from '../repositories/redis-client.js';
import { logger } from '../lib/logger.js';
import { getSafeValue } from '../utils/general.js';
import { ipLimitHandler } from '../middlewares/ipLimitHandler.js';

import { USER_OTP_TYPES } from '../mapping/user.map.js';

const usersRouter = new Hono();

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
            } catch { /* ignore */ }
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

const MAX_TIME_DIFF = 5 * 60 * 1000;

/** 虚拟验证码：前端生成后上报，服务端仅缓存用于登录校验，不发送真实短信 */
usersRouter.post('/otp/virtual', zValidator('json', VirtualCodeSchema), async (c) => {
    const { phone, code } = c.req.valid('json');
    await UsersService.storeVirtualCode(phone, code);
    return c.resOk({ phone }, '虚拟验证码已生成');
});

usersRouter.post('/otp/:type', zValidator('json', OTPUserSchema), ipLimitHandler({
    windowMs: 120 * 1000,
    maxRequests: 10,
    banTime: 1000 * 60 * 60
}), async (c) => {
    const { phone, timestamp } = c.req.valid('json');
    const { type } = c.req.param();
    type ValidUserOtpType = keyof typeof USER_OTP_TYPES;
    if (!(type in USER_OTP_TYPES) || !USER_OTP_TYPES[type as ValidUserOtpType]?.validate(type)) {
        throw new BusinessException('参数错误', 422);
    }
    if (!timeVerification(timestamp, MAX_TIME_DIFF)) {
        throw new BusinessException('请求已被拦截', 403);
    }
    const lockKey = `otp_lock:${type}:${phone}`;
    const acquired = await redis.set(lockKey, '1', 'EX', 60, 'NX');
    if (!acquired) {
        const ip = getSafeValue(c, 'clientIP', 'N/A');
        const reportData = {
            phone,
            type,
            timestamp,
            ip
        };
        throw new BusinessException('请求过于频繁，请在60秒后重试', 429, 'report', reportData);
    }

    const code = String(randomInt(100000, 999999)).padStart(6, '0');
    const label = USER_OTP_TYPES[type as ValidUserOtpType]?.label;

    try {
        if (process.env.NODE_ENV !== 'production') {
            console.log(`[OTP] 发送成功---> Type: ${label}, Phone: ${phone}, Code: ${code}`);
        } else {
            const SMS_Return = await UsersService.sendCode(phone, code);
            if (!SMS_Return) {
                throw new BusinessException('短信服务暂时不可用', 503);
            }
            if (!SMS_Return.state) {
                throw new BusinessException(SMS_Return.msg, SMS_Return.code);
            }
        }
        const cacheKey = `otp_verify:${type}:${phone}`;
        await redis.set(cacheKey, code, 'EX', 300);
        return c.resOk({ type }, '验证码发送成功');
    } catch (error: object | any) {
        await redis.del(lockKey);
        if (error instanceof BusinessException) {
            throw error;
        }
        logger.error(error);
        throw new BusinessException('短信服务暂时不可用，请稍后重试', 503);
    }
})

usersRouter.post('/', zValidator('json', CreateUserSchema), async (c) => {
    const { code, phone } = c.req.valid('json');
    const type = 'login';
    await UsersService.verifyCode(phone, type, code);
    const { uid, login_type, role } = await UsersService.login(phone)
    const payload = { uid, role }
    const token = await tokenManager.generateToken(c, payload, 1800, 3600 * 24);
    const clientIp = c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
        || c.req.header('x-real-ip') || undefined;
    if (clientIp) {
        UsersService.updateIp(uid, clientIp).catch(() => { });
    }
    return c.resOk({ uid, token }, login_type == 'login' ? '登录成功' : '成功创建用户');
});

/** 账号密码注册 */
usersRouter.post('/register', zValidator('json', RegisterSchema), async (c) => {
    const { account, password, nickname } = c.req.valid('json');
    const { uid, role } = await UsersService.registerByPassword(account, password, nickname);
    const token = await tokenManager.generateToken(c, { uid, role }, 1800, 3600 * 24);
    const clientIp = c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
        || c.req.header('x-real-ip') || undefined;
    if (clientIp) {
        UsersService.updateIp(uid, clientIp).catch(() => { });
    }
    return c.resOk({ uid, token }, '注册成功');
});

/** 账号密码登录 */
usersRouter.post('/login/password', zValidator('json', PasswordLoginSchema), async (c) => {
    const { account, password } = c.req.valid('json');
    const { uid, role } = await UsersService.loginByPassword(account, password);
    const token = await tokenManager.generateToken(c, { uid, role }, 1800, 3600 * 24);
    const clientIp = c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
        || c.req.header('x-real-ip') || undefined;
    if (clientIp) {
        UsersService.updateIp(uid, clientIp).catch(() => { });
    }
    return c.resOk({ uid, token }, '登录成功');
});

usersRouter.post('/refresh', async (c) => {
    const authHeader = c.req.header('authorization');
    const refreshToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    if (!refreshToken) {
        return c.json({ code: 401, message: 'refreshToken 缺失' }, 401);
    }
    const result = await tokenManager.refresh(c, refreshToken);
    if (!result) {
        return c.json({ code: 401, message: 'refreshToken 无效或已过期' }, 401);
    }

    return c.resOk({ token: result.tokens, user: result.user }, '续签成功');
});

usersRouter.get('/me', tokenManager.authenticate(), async (c) => {
    const { uid } = c.get('jwtPayload') as { uid: string };
    const user = await UsersService.getUser(uid);
    return c.resOk(user, '获取用户信息成功');
});

usersRouter.patch('/me', tokenManager.authenticate(), zValidator('json', UpdateUserSchema), async (c) => {
    const { uid } = c.get('jwtPayload') as { uid: string };
    const patch = c.req.valid('json');
    const user = await UsersService.updateUser(uid, patch);
    return c.resOk(user, '更新成功');
});

usersRouter.post('/me/logout', tokenManager.authenticate(), async (c) => {
    const authHeader = c.req.header('authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] ?? '' : '';
    const { uid } = c.get('jwtPayload') as { uid: string };
    await tokenManager.invalidateUser(token, uid);
    return c.resOk(null, '退出成功');
});

usersRouter.get('/me/stats', tokenManager.authenticate(), async (c) => {
    const { uid } = c.get('jwtPayload') as { uid: string };
    const stats = await UsersService.getMyStats(uid);
    return c.resOk(stats, '获取统计成功');
});

usersRouter.get('/me/following', tokenManager.authenticate(), async (c) => {
    const list = await UsersService.getFollowingList(getUid(c));
    return c.resOk(list, '获取关注列表成功');
});

usersRouter.get('/me/followers', tokenManager.authenticate(), async (c) => {
    const list = await UsersService.getFollowerList(getUid(c));
    return c.resOk(list, '获取粉丝列表成功');
});

usersRouter.get('/:id/profile', optionalAuth(), async (c) => {
    const data = await UsersService.getUserProfile(c.req.param('id'), getOptionalUid(c));
    return c.resOk(data, '获取用户主页成功');
});

usersRouter.post('/:id/follow', tokenManager.authenticate(), async (c) => {
    const data = await UsersService.toggleFollow(getUid(c), c.req.param('id'));
    return c.resOk(data, data.followed ? '关注成功' : '取消关注');
});

export default usersRouter;
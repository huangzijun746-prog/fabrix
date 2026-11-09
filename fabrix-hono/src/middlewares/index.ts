/**
 * 中间件统一管理
 */
import type { Hono } from 'hono'
import { requestId } from 'hono/request-id';
import { cors } from 'hono/cors'
import { logger as Honologger } from 'hono/logger'

import { ipLimitHandler } from './ipLimitHandler.js';
import { responseHandler } from './responseHandler.js'
import { requestTimer } from './timer.js';
import { date } from '../lib/dayjs.js';

const isProd = process.env.NODE_ENV === 'production';
export default async function MiddlewareManager(app: Hono) {
    app.use('*', cors({
        origin: '*',
        allowMethods: ['GET', 'POST', 'OPTIONS', 'PUT', 'DELETE', 'PATCH'],
        allowHeaders: ['Content-Type', 'Authorization'],
        exposeHeaders: ['Content-Length'],
        credentials: false,
        maxAge: 86400,
    }));

    app.use('*', requestId());

    if (isProd) {
        app.use('*', Honologger((str) => {
            const timestamp = (date as any)().format('YYYY-MM-DD HH:mm:ss');
            console.log(`${timestamp} [CST] - ${str}`);
        }));
    }

    app.use('*', ipLimitHandler({
        windowMs: 200,
        maxRequests: 100,
        banTime: 1200
    }));
    // 请求计时
    app.use('*', requestTimer());
    // 响应处理
    app.use('*', responseHandler());
}
import type { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception';
import * as z from 'zod';
import { BusinessException } from './exceptions.js';
import { logger } from './logger.js';
import { date } from '../lib/dayjs.js';
export default async function ErrorManager(app: Hono) {
    app.onError((err, c) => {
        const requestId = c.get('requestId');
        if (err instanceof HTTPException) {
            const msg = err.message || '未知服务器错误';
            c.set('message', `[ERROR] ${msg}`);
            return c.json({
                success: false,
                message: msg,
                requestId,
                datetime: (date as any)().format('YYYY-MM-DD HH:mm:ss')
            }, err.status);
        }
        if (err instanceof BusinessException) {
            const msg = err.message || '未知服务器错误';
            const type = err.type || '';
            if (type === 'report') {
                console.log('上报报错信息--->', msg, '\n上报数据--->', err.data);
            }
            c.set('message', `[ERROR] ${msg}`);
            return c.json({
                success: false,
                message: msg,
                code: err.code,
                requestId,
                datetime: (date as any)().format('YYYY-MM-DD HH:mm:ss')
            }, err.status as any);
        }
        if (err instanceof z.ZodError) {
            return c.json({
                success: false,
                message: "参数错误",
                code: 422,
                requestId,
                datetime: (date as any)().format('YYYY-MM-DD HH:mm:ss')
            }, 422);
        }
        logger.error({ err, requestId }, 'Unhandled Server Error');
        const msg = err.message || '未知服务器错误';
        c.set('message', `[ERROR] ${msg}`);
        return c.json({
            success: false,
            message: msg,
            requestId,
            datetime: (date as any)().format('YYYY-MM-DD HH:mm:ss')
        }, 500);
    });
    app.notFound((c) => {
        c.set('message', `[ERROR] Resource not found: ${c.req.path}`);
        return c.json({
            success: false,
            message: `Resource not found: ${c.req.path}`,
            requestId: c.get('requestId'),
            datetime: (date as any)().format('YYYY-MM-DD HH:mm:ss')
        }, 404);
    });
}
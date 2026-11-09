/**
 * 统一响应处理
 */
import type { MiddlewareHandler } from 'hono';
import { date } from '../lib/dayjs.js';

export const responseHandler = (): MiddlewareHandler => async (c, next) => {
    c.resOk = (data, message = '操作成功') => {
        c.set('message', message);
        return c.json({
            success: true,
            message,
            data,
            requestId: c.get('requestId'),
            datetime: (date as any)().format('YYYY-MM-DD HH:mm:ss'),
        }, 200);
    };
    await next();
};
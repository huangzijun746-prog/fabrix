/**
 * 请求计时中间件
 */
import type { Context, Next } from 'hono';

import { date } from '../lib/dayjs.js';
import { logger } from '../lib/logger.js';
import type { LogBlock } from '../types/log.js';
import { writeLog } from '../lib/mysql-log.js';

const isDev = process.env.NODE_ENV === 'development';
const isProd = process.env.NODE_ENV === 'production';

export const requestTimer = () => async (c: Context, next: Next) => {
    const start = performance.now();
    await next();
    const end = performance.now();
    const duration = (end - start).toFixed(3);
    const statusCode = c.res.status;
    const logBlock = {
            separator: '='.repeat(50),
            time: (date as any)().format('YYYY-MM-DD HH:mm:ss'),
            method: c.req.method,
            path: c.req.path,
            status: statusCode,
            message: c.get('message') || 'N/A',
            duration: `${duration}ms`,
            requestId: c.get('requestId') || 'N/A',
            ip: c.get('clientIP') || 'N/A'
        };

    if (statusCode !== 204 && statusCode >= 300) {
        const level = statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';
        writeLog({
            request_id: logBlock.requestId,
            method: logBlock.method,
            path: logBlock.path,
            status_code: statusCode,
            duration_ms: Math.round(+duration),
            ip: logBlock.ip,
            user_id: (c.get('jwtPayload') as any)?.uid,
            message: logBlock.message,
            level,
        }).catch(() => {});
    }

    if (isDev) {
        if (statusCode === 204) return;
        return logTemplate(logBlock);
    }
    if (isProd) {
        if (statusCode === 204) return;
        const { separator, ...errorLog } = logBlock;
        if (statusCode !== 200) {
            return statusCode === 404 ? logger.warn(errorLog) : logger.error(errorLog);
        }
        return logTemplate(logBlock);
    }
    if (+duration > 5000) {
        const { separator, ...warnLog } = logBlock;
        logger.warn(warnLog);
    }
};
/**
 * 日志模板
 */
const logTemplate = (logBlock: LogBlock) => {
    return console.log(
        `\n\u001b[44m\u001b[37m ${logBlock.separator} \u001b[0m\n` +
        `\n${logBlock.time}\n` +
        `\u001b[32mMethod:\u001b[0m \u001b[97m${logBlock.method}\u001b[0m\n` +
        `\u001b[34mPath:\u001b[0m \u001b[97m${logBlock.path}\u001b[0m\n` +
        `\u001b[33mStatus:\u001b[0m \u001b[97m${logBlock.status}\u001b[0m\n` +
        `\u001b[36mMessage:\u001b[0m \u001b[97m${logBlock.message}\u001b[0m\n` +
        `\u001b[35mDuration:\u001b[0m \u001b[97m${logBlock.duration}\u001b[0m\n` +
        `\u001b[31mRequest ID:\u001b[0m \u001b[97m${logBlock.requestId}\u001b[0m\n` +
        `\u001b[32mIP:\u001b[0m \u001b[97m${logBlock.ip}\u001b[0m\n` +
        `\u001b[44m\u001b[37m ${logBlock.separator} \u001b[0m`
    );
};

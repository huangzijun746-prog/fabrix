/**
 * MySQL 日志持久化
 */
import pool from '../repositories/mysql-client.js';

export interface RequestLog {
    request_id?: string;
    method?: string;
    path?: string;
    status_code?: number;
    duration_ms?: number;
    ip?: string;
    user_id?: string;
    message: string;
    level: 'debug' | 'info' | 'warn' | 'error' | 'fatal';
    meta?: Record<string, unknown>;
}

export async function writeLog(log: RequestLog): Promise<void> {
    try {
        await pool.execute(
            `INSERT INTO request_logs
             (request_id, method, path, status_code, duration_ms, ip, user_id, message, level, meta, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
            [
                log.request_id ?? null,
                log.method ?? null,
                log.path ?? null,
                log.status_code ?? null,
                log.duration_ms ?? null,
                log.ip ?? null,
                log.user_id ?? null,
                log.message,
                log.level,
                log.meta ? JSON.stringify(log.meta) : null,
            ]
        );
    } catch {
        
    }
}

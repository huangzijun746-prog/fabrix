/**
 * 浏览量 Redis → DB 同步脚本
 */
import postgres from 'postgres';
import Redis from 'ioredis';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

try {
    const envPath = resolve(dirname(fileURLToPath(import.meta.url)), '../../.env');
    const envContent = readFileSync(envPath, 'utf-8');
    for (const line of envContent.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx < 0) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
        if (!process.env[key]) process.env[key] = val;
    }
} catch { }

const DRY_RUN = !process.argv.includes('--execute');
const CLEAR_MODE = process.argv.includes('--clear');

const redis = new Redis({
    host: process.env.REDIS_HOST,
    port: Number(process.env.REDIS_PORT),
    password: process.env.REDIS_PASSWORD,
    retryStrategy: () => null,
    maxRetriesPerRequest: 3,
});

const sql = postgres({
    host: process.env.PG_HOST,
    port: Number(process.env.PG_PORT) || 5432,
    database: process.env.PG_DATABASE,
    user: process.env.PG_USER,
    password: process.env.PG_PASSWORD,
    max: 5,
    ssl: false,
});

function log(msg: string, type: 'info' | 'success' | 'warn' | 'error' = 'info') {
    const prefix = { info: '  ℹ', success: '  ✓', warn: '  ⚠', error: '  ✗' }[type];
    console.log(`${prefix} ${msg}`);
}

function separator(label: string) {
    console.log(`\n${'─'.repeat(60)}`);
    console.log(` ${label}`);
    console.log(`${'─'.repeat(60)}`);
}

async function main() {
    console.log('\n浏览量 Redis → DB 同步脚本\n');

    if (CLEAR_MODE) {
        separator('清除 Redis 浏览数据（--clear）');
        const keys: string[] = [];
        for await (const key of redis.scanStream({ match: 'feed:viewers:*', count: 1000 })) {
            keys.push(key);
        }
        if (keys.length === 0) {
            log('没有找到 feed:viewers:* 键', 'info');
        } else {
            log(`找到 ${keys.length} 个 view key`, 'info');
            if (DRY_RUN) {
                log('DRY RUN — 不执行删除', 'warn');
                keys.slice(0, 5).forEach((k) => log(`  将删除: ${k}`, 'info'));
                if (keys.length > 5) log(`  ... 还有 ${keys.length - 5} 个`, 'info');
            } else {
                const pipeline = redis.pipeline();
                keys.forEach((k) => pipeline.del(k));
                await pipeline.exec();
                log(`已删除 ${keys.length} 个 key`, 'success');
            }
        }
        await redis.quit();
        await sql.end();
        return;
    }

    if (DRY_RUN) {
        console.log('⚠  DRY RUN 模式 — 仅预览，不写入数据库\n');
    }

    try {
        await sql`SELECT 1`;
        await redis.ping();
        log('已连接 Redis + PostgreSQL', 'success');

        separator('Step 1: 读取 feed_items');
        const rows: { id: string; views: number | null }[] = await sql`
            SELECT id, views FROM feed_items ORDER BY created_at DESC
        ` as any;
        log(`共 ${rows.length} 条 feed_items`, 'info');

        if (rows.length === 0) {
            log('没有 feed_items，跳过', 'warn');
            return;
        }

        separator('Step 2: 从 Redis 批量读取浏览量');
        const VIEWERS_KEY = (id: string) => `feed:viewers:${id}`;

        const pipeline = redis.pipeline();
        for (const row of rows) {
            pipeline.scard(VIEWERS_KEY(row.id));
        }
        const redisCounts = await pipeline.exec();

        let updated = 0;
        let skipped = 0;
        const changes: { id: string; db: number; redis: number }[] = [];

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const redisCount = (redisCounts?.[i]?.[1] as number) ?? 0;
            const dbCount = Number(row.views ?? 0);

            if (redisCount > 0 || dbCount > 0) {
                changes.push({ id: row.id, db: dbCount, redis: redisCount });
            }

            if (redisCount !== dbCount) {
                if (redisCount > 0) {
                    updated++;
                    log(`  [${row.id.slice(0, 8)}] DB=${dbCount} → Redis=${redisCount}  ${redisCount > dbCount ? '↑' : '↓'}`, 'warn');
                }
            } else {
                skipped++;
            }
        }

        separator('Step 3: 回写数据库');
        if (DRY_RUN) {
            log('DRY RUN — 未执行更新', 'warn');
            const toUpdate = changes.filter((c) => c.redis !== c.db);
            console.log(`\n  将更新 ${toUpdate.length} 条记录：`);
            for (const c of toUpdate.slice(0, 20)) {
                console.log(`    ${c.id.slice(0, 8)}...  ${c.db} → ${c.redis}`);
            }
            if (toUpdate.length > 20) log(`  ... 还有 ${toUpdate.length - 20} 条`, 'info');
        } else {
            const toUpdate = changes.filter((c) => c.redis !== c.db && c.redis > 0);
            if (toUpdate.length > 0) {
                await sql.begin(async (tx: any) => {
                    for (const c of toUpdate) {
                        await tx`UPDATE feed_items SET views = ${c.redis}, updated_at = NOW() WHERE id = ${c.id}`;
                    }
                });
            }
            log(`已更新 ${toUpdate.length} 条记录，${skipped} 条无需变更`, 'success');

            separator('Step 4: 同步 Redis 缓存计数键');
            const cachePipeline = redis.pipeline();
            for (const row of rows) {
                const redisCount = (redisCounts?.[rows.indexOf(row)]?.[1] as number) ?? 0;
                cachePipeline.set(`feed:views:${row.id}`, String(redisCount), 'EX', 86400 * 7);
            }
            await cachePipeline.exec();
            log('Redis 缓存计数键已同步', 'success');
        }

        separator('同步完成');
        log(`总记录: ${rows.length}，更新: ${updated}，跳过: ${skipped}`, 'info');
        log(DRY_RUN ? '重新运行加 --execute 执行实际写入' : '所有数据已同步完毕', DRY_RUN ? 'warn' : 'success');

    } catch (err) {
        log(`同步失败: ${(err as Error).message}`, 'error');
        console.error(err);
        process.exit(1);
    } finally {
        await redis.quit();
        await sql.end();
    }
}

main();

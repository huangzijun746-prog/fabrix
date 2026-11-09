/**
 * 数据库初始化脚本
 *
 * 开关：在 .env 中设置 DB_SEED=true，或运行时传入环境变量
 *   DB_SEED=true npx tsx src/db/seed.ts
 *
 * 若 DB_SEED 不为 'true'，脚本直接退出，不做任何操作。
 */

import 'dotenv/config';

if (process.env.DB_SEED !== 'true') {
    console.log('⏭  DB_SEED != true，跳过初始化。如需执行请设置 DB_SEED=true');
    process.exit(0);
}

import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { sql } from 'drizzle-orm';
import * as schema from '../repositories/schema/index.js';
import pool from '../repositories/mysql-client.js';

const client = postgres({
    host: process.env.PG_HOST,
    port: Number(process.env.PG_PORT) || 5432,
    database: process.env.PG_DATABASE,
    user: process.env.PG_USER,
    password: process.env.PG_PASSWORD,
});
const db = drizzle(client, { schema });

// ─────────────────────────────────────────────
// 工具函数
// ─────────────────────────────────────────────
async function truncateAll() {
    console.log('🗑  清空旧数据…');
    await db.execute(sql`TRUNCATE feed_likes, feed_items, wardrobe_items, outfits, studios, users RESTART IDENTITY CASCADE`);
}

// ─────────────────────────────────────────────
// Seed 数据
// ─────────────────────────────────────────────
async function seedStudios() {
    console.log('🏠 初始化工作室…');
    // First, ensure there are users to associate with studios
    const existingUsers = await db.select({ id: schema.users.id }).from(schema.users).limit(3);
    if (existingUsers.length < 3) {
        console.log('⚠️  跳过工作室初始化：用户数量不足');
        return;
    }
    // Ensure the studios table exists before inserting
    if (!schema.studios) {
        console.log('⚠️  工作室表未定义，跳过初始化');
        return;
    }
    await db.insert(schema.studios).values([
        {
            id: '00000000-0000-0000-0000-000000000001',
            userId: existingUsers[0]?.id,
            name: 'MUSE 缪斯工作室',
            avatar: 'https://i.pravatar.cc/80?img=1',
            desc: '专注于 AI 辅助设计的高端成衣工作室，擅长廓形与面料创新。',
            productCount: 0,
            tags: ['AI设计', '高端成衣', '廓形'],
            status: 'approved',
        },
        {
            id: '00000000-0000-0000-0000-000000000002',
            userId: existingUsers[1]?.id,
            name: 'THREAD 线程工作室',
            avatar: 'https://i.pravatar.cc/80?img=2',
            desc: '以科技面料和功能性设计见长，通勤与运动场景的专家。',
            productCount: 0,
            tags: ['科技面料', '通勤', '功能性'],
            status: 'approved',
        },
        {
            id: '00000000-0000-0000-0000-000000000003',
            userId: existingUsers[2]?.id,
            name: 'PALETTE 调色板',
            avatar: 'https://i.pravatar.cc/80?img=3',
            desc: 'AI 色彩算法驱动，专注印花与色彩搭配设计。',
            productCount: 0,
            tags: ['印花', 'AI配色', '真丝'],
            status: 'approved',
        },
    ]).onConflictDoNothing();
}

async function seedUsers() {
    console.log('👤 初始化演示用户…');
    await db.insert(schema.users).values([
        { id: '00000000-0000-0000-0001-000000000001', phone: '13800000001', nickname: '林晓薇', avatar: 'https://i.pravatar.cc/80?img=23', role: 'user' },
        { id: '00000000-0000-0000-0001-000000000002', phone: '13800000002', nickname: '陈思远', avatar: 'https://i.pravatar.cc/80?img=11', role: 'studio' },
        { id: '00000000-0000-0000-0001-000000000003', phone: '13800000003', nickname: 'Mia Laurent', avatar: 'https://i.pravatar.cc/80?img=25', role: 'studio' },
        { id: '00000000-0000-0000-0001-000000000004', phone: '13800000004', nickname: '张玮琛', avatar: 'https://i.pravatar.cc/80?img=15', role: 'user' },
        { id: '00000000-0000-0000-0001-000000000005', phone: '13800000005', nickname: 'Kevin Wu', avatar: 'https://i.pravatar.cc/80?img=33', role: 'user' },
        { id: '00000000-0000-0000-0001-000000000006', phone: '13800000000', nickname: 'Admin', avatar: 'https://i.pravatar.cc/80?img=99', role: 'admin' },
    ]).onConflictDoNothing();
}

async function seedMysqlLogs() {
    console.log('📋 初始化 MySQL 日志表…');
    try {
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS \`request_logs\` (
              \`id\`          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
              \`request_id\`  VARCHAR(64),
              \`method\`      VARCHAR(10),
              \`path\`        VARCHAR(500),
              \`status_code\` SMALLINT UNSIGNED,
              \`duration_ms\` INT UNSIGNED,
              \`ip\`          VARCHAR(64),
              \`user_id\`     VARCHAR(64),
              \`message\`     TEXT NOT NULL,
              \`level\`       ENUM('debug','info','warn','error','fatal') NOT NULL DEFAULT 'info',
              \`meta\`        JSON,
              \`created_at\`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              INDEX idx_created_at (\`created_at\`),
              INDEX idx_level (\`level\`),
              INDEX idx_path (\`path\`(255))
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);
    } catch (err) {
        console.log(`⚠️  跳过 MySQL 日志表初始化（MySQL 为可选组件）: ${(err as Error).message}`);
    }
}

// ─────────────────────────────────────────────
// 主流程
// ─────────────────────────────────────────────
async function main() {
    console.log('\n🚀 开始初始化数据库\n');
    try {
        await seedMysqlLogs();
        await truncateAll();
        await seedUsers();           // Users first
        await seedStudios();         // Then studios (depends on users)
        // 不写入 Feed 演示内容：社区内容应由真实用户发布
        console.log('\n✅ 数据库初始化完成\n');
    } catch (err) {
        console.error('\n❌ 初始化失败:', err);
        process.exit(1);
    } finally {
        await client.end();
        await pool.end().catch(() => { });
    }
}

main();
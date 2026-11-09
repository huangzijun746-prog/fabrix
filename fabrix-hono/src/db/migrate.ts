/**
 * 数据库迁移脚本
 */
import postgres from 'postgres';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

try {
    const envPath = resolve(__dirname, '../../.env');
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

const DRY_RUN = process.argv.includes('--dry-run');
const FULL_SYNC = process.argv.includes('--full');

const sql = postgres({
    host: process.env.PG_HOST,
    port: Number(process.env.PG_PORT) || 5432,
    database: process.env.PG_DATABASE,
    user: process.env.PG_USER,
    password: process.env.PG_PASSWORD,
    max: 5,
    ssl: false,
});

async function columnExists(table: string, column: string): Promise<boolean> {
    const [row] = await sql`
        SELECT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = ${table}
              AND column_name = ${column}
        ) as exists
    `;
    return row.exists;
}

async function tableExists(table: string): Promise<boolean> {
    const [row] = await sql`
        SELECT EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = ${table}
        ) as exists
    `;
    return row.exists;
}

async function enumTypeExists(name: string): Promise<boolean> {
    const [row] = await sql`
        SELECT EXISTS (
            SELECT 1 FROM pg_type WHERE typname = ${name}
        ) as exists
    `;
    return row.exists;
}

async function fkExists(table: string, constraintName: string): Promise<boolean> {
    const [row] = await sql`
        SELECT EXISTS (
            SELECT 1 FROM information_schema.table_constraints
            WHERE constraint_schema = 'public'
              AND table_name = ${table}
              AND constraint_name = ${constraintName}
        ) as exists
    `;
    return row.exists;
}

async function primaryKeyExists(table: string): Promise<boolean> {
    const [row] = await sql`
        SELECT EXISTS (
            SELECT 1 FROM information_schema.table_constraints
            WHERE constraint_schema = 'public'
              AND table_name = ${table}
              AND constraint_type = 'PRIMARY KEY'
        ) as exists
    `;
    return row.exists;
}

function log(msg: string, type: 'info' | 'success' | 'warn' | 'error' | 'sql' = 'info') {
    const prefix = {
        info: '  ℹ',
        success: '  ✓',
        warn: '  ⚠',
        error: '  ✗',
        sql: '  →',
    }[type];
    console.log(`${prefix} ${msg}`);
}

function separator(label: string) {
    console.log(`\n${'─'.repeat(60)}`);
    console.log(` ${label}`);
    console.log(`${'─'.repeat(60)}`);
}

async function migrate() {
    console.log('\n衣见倾心 数据库迁移脚本\n');

    if (DRY_RUN) {
        console.log('DRY RUN 模式 — 仅预览 SQL，不执行任何操作\n');
    }

    try {
        await sql`SELECT 1`;
        log(`已连接 PostgreSQL ${process.env.PG_HOST}:${process.env.PG_PORT}/${process.env.PG_DATABASE}`, 'success');

        separator('Step 1: ENUM 类型');

        if (!(await enumTypeExists('studio_status'))) {
            log('创建 enum: studio_status', 'sql');
            if (!DRY_RUN) await sql`CREATE TYPE studio_status AS ENUM ('pending', 'approved', 'rejected')`;
            log('已创建 studio_status', 'success');
        } else {
            log('studio_status 已存在，跳过', 'info');
        }

        if (!(await enumTypeExists('user_role'))) {
            log('创建 enum: user_role', 'sql');
            if (!DRY_RUN) await sql`CREATE TYPE user_role AS ENUM ('user', 'studio', 'admin')`;
            log('已创建 user_role', 'success');
        } else {
            log('user_role 已存在，跳过', 'info');
        }

        if (!(await enumTypeExists('report_target_type'))) {
            log('创建 enum: report_target_type', 'sql');
            if (!DRY_RUN) await sql`CREATE TYPE report_target_type AS ENUM ('product', 'feed', 'comment', 'studio', 'user')`;
            log('已创建 report_target_type', 'success');
        } else {
            log('report_target_type 已存在，跳过', 'info');
        }

        if (!(await enumTypeExists('report_status'))) {
            log('创建 enum: report_status', 'sql');
            if (!DRY_RUN) await sql`CREATE TYPE report_status AS ENUM ('pending', 'approved', 'rejected')`;
            log('已创建 report_status', 'success');
        } else {
            log('report_status 已存在，跳过', 'info');
        }

        if (!(await enumTypeExists('notification_type'))) {
            log('创建 enum: notification_type', 'sql');
            if (!DRY_RUN) await sql`CREATE TYPE notification_type AS ENUM ('like', 'comment', 'follow', 'new_post', 'system', 'message')`;
            log('已创建 notification_type', 'success');
        } else {
            log('notification_type 已存在，跳过', 'info');
        }

        if (!(await enumTypeExists('conversation_target_type'))) {
            log('创建 enum: conversation_target_type', 'sql');
            if (!DRY_RUN) await sql`CREATE TYPE conversation_target_type AS ENUM ('user', 'studio')`;
            log('已创建 conversation_target_type', 'success');
        } else {
            log('conversation_target_type 已存在，跳过', 'info');
        }

        separator('Step 1.5: 核心业务表');

        // 核心表按外键依赖顺序创建；全部 IF NOT EXISTS，重复执行安全
        if (!DRY_RUN) await sql`
            CREATE TABLE IF NOT EXISTS users (
                id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                phone varchar(20) UNIQUE,
                account varchar(50) UNIQUE,
                password_hash varchar(255),
                nickname varchar(50),
                avatar text,
                bio text,
                role user_role DEFAULT 'user',
                last_ip varchar(45),
                last_adcode varchar(12),
                is_active boolean DEFAULT true,
                height real,
                weight real,
                bust real,
                waist real,
                hip real,
                created_at timestamp DEFAULT now(),
                updated_at timestamp DEFAULT now()
            )
        `;
        log('users 表已就绪', 'success');

        if (!DRY_RUN) await sql`
            CREATE TABLE IF NOT EXISTS user_follows (
                id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                follower_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                following_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                created_at timestamp DEFAULT now()
            )
        `;
        if (!DRY_RUN) await sql`CREATE UNIQUE INDEX IF NOT EXISTS user_follows_unique_idx ON user_follows(follower_id, following_id)`;
        log('user_follows 表已就绪', 'success');

        if (!DRY_RUN) await sql`
            CREATE TABLE IF NOT EXISTS studios (
                id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
                name varchar(100) NOT NULL,
                avatar text,
                "desc" text,
                tags jsonb DEFAULT '[]'::jsonb,
                product_count integer DEFAULT 0,
                status studio_status DEFAULT 'pending',
                reject_reason text,
                applicant_id uuid REFERENCES users(id) ON DELETE SET NULL,
                applied_at timestamp,
                reviewed_at timestamp,
                created_at timestamp DEFAULT now(),
                updated_at timestamp DEFAULT now()
            )
        `;
        log('studios 表已就绪', 'success');

        if (!DRY_RUN) await sql`
            CREATE TABLE IF NOT EXISTS wardrobe_items (
                id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                image text NOT NULL,
                title varchar(200) NOT NULL,
                "desc" text,
                category varchar(50) NOT NULL,
                color varchar(50),
                brand varchar(100),
                purchased_at varchar(20),
                tags jsonb DEFAULT '[]'::jsonb,
                vector jsonb,
                ai_generated boolean DEFAULT false,
                ai_analysis jsonb,
                created_at timestamp DEFAULT now()
            )
        `;
        log('wardrobe_items 表已就绪', 'success');

        if (!DRY_RUN) await sql`
            CREATE TABLE IF NOT EXISTS feed_items (
                id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                author_id uuid NOT NULL,
                image text,
                images jsonb DEFAULT '[]'::jsonb,
                tag varchar(50) NOT NULL,
                title varchar(200) NOT NULL,
                "desc" text,
                topics jsonb DEFAULT '[]'::jsonb,
                likes integer DEFAULT 0,
                comments integer DEFAULT 0,
                collects integer DEFAULT 0,
                views integer DEFAULT 0,
                product_ids jsonb DEFAULT '[]'::jsonb,
                published_at timestamp DEFAULT now(),
                hidden boolean DEFAULT false,
                is_deleted boolean DEFAULT false,
                created_at timestamp DEFAULT now()
            )
        `;
        log('feed_items 表已就绪', 'success');

        if (!DRY_RUN) await sql`
            CREATE TABLE IF NOT EXISTS feed_likes (
                id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                user_id uuid NOT NULL REFERENCES users(id),
                feed_item_id uuid NOT NULL REFERENCES feed_items(id) ON DELETE CASCADE,
                created_at timestamp DEFAULT now()
            )
        `;
        if (!DRY_RUN) await sql`
            CREATE TABLE IF NOT EXISTS feed_collects (
                id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                user_id uuid NOT NULL REFERENCES users(id),
                feed_item_id uuid NOT NULL REFERENCES feed_items(id) ON DELETE CASCADE,
                created_at timestamp DEFAULT now()
            )
        `;
        log('feed_likes / feed_collects 表已就绪', 'success');

        if (!DRY_RUN) await sql`
            CREATE TABLE IF NOT EXISTS feed_comments (
                id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                feed_item_id uuid NOT NULL REFERENCES feed_items(id) ON DELETE CASCADE,
                user_id uuid NOT NULL REFERENCES users(id),
                parent_id uuid,
                reply_to_id uuid,
                content text NOT NULL,
                likes integer DEFAULT 0,
                is_deleted boolean DEFAULT false,
                created_at timestamp DEFAULT now()
            )
        `;
        if (!DRY_RUN) await sql`
            CREATE TABLE IF NOT EXISTS feed_comment_likes (
                id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                user_id uuid NOT NULL REFERENCES users(id),
                comment_id uuid NOT NULL REFERENCES feed_comments(id) ON DELETE CASCADE,
                created_at timestamp DEFAULT now()
            )
        `;
        log('feed_comments / feed_comment_likes 表已就绪', 'success');

        if (FULL_SYNC) {
            separator('Step 2: 完整建表（--full 模式）');

            const tables = [
                'feed_collects', 'feed_comment_likes',
                'feed_comments', 'feed_items', 'feed_likes',
                'outfits', 'reports', 'schedules', 'studios', 'user_follows', 'users', 'wardrobe_items',
            ];

            for (const table of tables) {
                if (await tableExists(table)) {
                    log(`表 ${table} 已存在，跳过`, 'info');
                } else {
                    log(`表 ${table} 不存在 — 请执行 pnpm db:migrate 完成建表`, 'warn');
                }
            }
        }

        separator('Step 2b: feed_items 表修复（浏览量）');

        const [tallTypeRow] = await sql`
            SELECT data_type FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'feed_items' AND column_name = 'tall'
        `;
        const tallIsBoolean = tallTypeRow && tallTypeRow.data_type === 'boolean';

        if (!(await columnExists('feed_items', 'views'))) {
            log('添加列: views integer', 'sql');
            if (!DRY_RUN) await sql`ALTER TABLE feed_items ADD COLUMN views integer DEFAULT 0`;
            log('已添加 views 列', 'success');
        } else {
            log('views 已存在，跳过', 'info');
        }

        if (tallIsBoolean) {
            log('tall 列为 boolean，开始迁移数据到 views 列...', 'warn');
            if (!DRY_RUN) {
                await sql`UPDATE feed_items SET views = 1 WHERE tall = true`;
                await sql`UPDATE feed_items SET views = 0 WHERE tall = false AND views = 0`;
            }
            log('数据迁移完成', 'success');
        } else {
            log('tall 列类型正确，跳过', 'info');
        }

        separator('Step 3: studios 表列修复');

        if (!(await columnExists('studios', 'applicant_id'))) {
            log('添加列: applicant_id uuid', 'sql');
            if (!DRY_RUN) {
                await sql`ALTER TABLE studios ADD COLUMN applicant_id uuid`;
                await sql`ALTER TABLE studios ADD CONSTRAINT studios_applicant_id_users_id_fk
                          FOREIGN KEY (applicant_id) REFERENCES users(id) ON DELETE SET NULL`;
            }
            log('已添加 applicant_id + FK', 'success');
        } else {
            log('applicant_id 已存在，跳过', 'info');
        }

        if (!(await columnExists('studios', 'applied_at'))) {
            log('添加列: applied_at timestamp(6)', 'sql');
            if (!DRY_RUN) await sql`ALTER TABLE studios ADD COLUMN applied_at timestamp(6)`;
            log('已添加 applied_at', 'success');
        } else {
            log('applied_at 已存在，跳过', 'info');
        }

        if (!(await columnExists('studios', 'reviewed_at'))) {
            log('添加列: reviewed_at timestamp(6)', 'sql');
            if (!DRY_RUN) await sql`ALTER TABLE studios ADD COLUMN reviewed_at timestamp(6)`;
            log('已添加 reviewed_at', 'success');
        } else {
            log('reviewed_at 已存在，跳过', 'info');
        }

        separator('Step 3b: feed_comments 表列修复');

        if (!(await columnExists('feed_comments', 'is_deleted'))) {
            log('添加列: is_deleted boolean', 'sql');
            if (!DRY_RUN) await sql`ALTER TABLE feed_comments ADD COLUMN is_deleted boolean DEFAULT false`;
            log('已添加 is_deleted 列', 'success');
        } else {
            log('is_deleted 已存在，跳过', 'info');
        }

        separator('Step 3c: reports 表');

        if (!(await tableExists('reports'))) {
            log('创建表: reports', 'sql');
            if (!DRY_RUN) {
                await sql`
                    CREATE TABLE reports (
                        id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                        reporter_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        target_type report_target_type NOT NULL,
                        target_id uuid NOT NULL,
                        reason varchar(100) NOT NULL,
                        description text,
                        status report_status DEFAULT 'pending',
                        handler_id uuid REFERENCES users(id) ON DELETE SET NULL,
                        handled_at timestamp(6),
                        created_at timestamp(6) DEFAULT now()
                    )
                `;
                await sql`CREATE INDEX reports_target_idx ON reports(target_type, target_id)`;
                await sql`CREATE INDEX reports_status_idx ON reports(status)`;
            }
            log('已创建 reports 表 + 索引', 'success');
        } else {
            log('reports 表已存在，跳过', 'info');
        }

        separator('Step 5: 验证 studios 表');

        const studiosColumns = [
            'id', 'user_id', 'name', 'avatar', 'desc', 'tags',
            'product_count', 'status', 'reject_reason',
            'applicant_id', 'applied_at', 'reviewed_at', 'created_at', 'updated_at',
        ];
        for (const col of studiosColumns) {
            const exists = await columnExists('studios', col);
            if (exists) {
                log(`  ✓ ${col}`, 'success');
            } else {
                log(`  ✗ ${col} 缺失！`, 'error');
            }
        }

        separator('Step 5: 验证 users 表');

        const usersColumns = [
            'id', 'phone', 'nickname', 'avatar', 'is_active',
            'created_at', 'updated_at', 'bio', 'last_ip', 'last_adcode', 'role',
        ];
        for (const col of usersColumns) {
            const exists = await columnExists('users', col);
            if (exists) {
                log(`  ✓ ${col}`, 'success');
            } else {
                log(`  ✗ ${col} 缺失！`, 'error');
            }
        }

        separator('Step 7: feed_items 表浏览量列');

        if (!(await columnExists('feed_items', 'views'))) {
            log('添加列: views integer DEFAULT 0', 'sql');
            if (!DRY_RUN) await sql`ALTER TABLE feed_items ADD COLUMN views integer DEFAULT 0 NOT NULL`;
            log('已添加 views', 'success');
        } else {
            log('views 已存在，跳过', 'info');
        }

        separator('迁移完成');

        if (DRY_RUN) {
            log('以上为预览的 SQL 语句，未执行任何更改', 'warn');
        } else {
            log('所有迁移步骤执行完毕', 'success');
            log('如果上方有缺失列的错误，请手动执行 ALTER TABLE 语句', 'warn');
        }

        separator('Step 8: 通知/私信表');

        if (!(await tableExists('notifications'))) {
            log('创建表: notifications', 'sql');
            if (!DRY_RUN) {
                await sql`
                    CREATE TABLE notifications (
                        id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        type notification_type NOT NULL,
                        title varchar(200) NOT NULL,
                        content text,
                        avatar varchar(500),
                        target_id uuid,
                        target_type varchar(50),
                        read boolean DEFAULT false NOT NULL,
                        created_at timestamp(6) DEFAULT now() NOT NULL
                    )
                `;
                await sql`CREATE INDEX notifications_user_created_idx ON notifications(user_id, created_at DESC)`;
            }
            log('已创建 notifications 表 + 索引', 'success');
        } else {
            log('notifications 表已存在，跳过', 'info');
        }

        if (!(await tableExists('conversations'))) {
            log('创建表: conversations', 'sql');
            if (!DRY_RUN) {
                await sql`
                    CREATE TABLE conversations (
                        id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        target_id uuid NOT NULL,
                        target_type conversation_target_type NOT NULL,
                        last_message text,
                        last_message_at timestamp(6),
                        unread_count integer DEFAULT 0 NOT NULL,
                        created_at timestamp(6) DEFAULT now() NOT NULL,
                        updated_at timestamp(6) DEFAULT now() NOT NULL
                    )
                `;
                await sql`CREATE UNIQUE INDEX conversations_user_target_idx ON conversations(user_id, target_id, target_type)`;
            }
            log('已创建 conversations 表 + 索引', 'success');
        } else {
            log('conversations 表已存在，跳过', 'info');
        }

        if (!(await tableExists('messages'))) {
            log('创建表: messages', 'sql');
            if (!DRY_RUN) {
                await sql`
                    CREATE TABLE messages (
                        id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                        conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
                        sender_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        content text NOT NULL,
                        created_at timestamp(6) DEFAULT now() NOT NULL
                    )
                `;
                await sql`CREATE INDEX messages_conversation_created_idx ON messages(conversation_id, created_at DESC)`;
            }
            log('已创建 messages 表 + 索引', 'success');
        } else {
            log('messages 表已存在，跳过', 'info');
        }

        separator('Step 9: feed_items 表软删除与隐藏列');

        if (!(await columnExists('feed_items', 'hidden'))) {
            log('添加列: hidden boolean DEFAULT false', 'sql');
            if (!DRY_RUN) await sql`ALTER TABLE feed_items ADD COLUMN hidden boolean DEFAULT false`;
            log('已添加 hidden 列', 'success');
        } else {
            log('hidden 已存在，跳过', 'info');
        }

        if (!(await columnExists('feed_items', 'is_deleted'))) {
            log('添加列: is_deleted boolean DEFAULT false', 'sql');
            if (!DRY_RUN) await sql`ALTER TABLE feed_items ADD COLUMN is_deleted boolean DEFAULT false`;
            log('已添加 is_deleted 列', 'success');
        } else {
            log('is_deleted 已存在，跳过', 'info');
        }

        separator('Phase 5-1: users 表人体数据字段');

        const bodyFields = ['height', 'weight', 'bust', 'waist', 'hip'];
        for (const col of bodyFields) {
            if (!(await columnExists('users', col))) {
                log(`添加列: ${col} real`, 'sql');
                if (!DRY_RUN) await sql`ALTER TABLE users ADD COLUMN ${sql.unsafe(col)} real`;
                log(`已添加 ${col} 列`, 'success');
            } else {
                log(`${col} 已存在，跳过`, 'info');
            }
        }

        separator('Phase 5-2: wardrobe_items AI 分析字段');

        if (!(await columnExists('wardrobe_items', 'ai_analysis'))) {
            log('添加列: ai_analysis jsonb', 'sql');
            if (!DRY_RUN) await sql`ALTER TABLE wardrobe_items ADD COLUMN ai_analysis jsonb`;
            log('已添加 ai_analysis 列', 'success');
        } else {
            log('ai_analysis 已存在，跳过', 'info');
        }

        separator('Phase 5-3: studio_chat_settings 表');

        if (!(await tableExists('studio_chat_settings'))) {
            log('创建表: studio_chat_settings', 'sql');
            if (!DRY_RUN) await sql`
                CREATE TABLE studio_chat_settings (
                    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                    studio_id uuid NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
                    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    ai_enabled boolean NOT NULL DEFAULT true,
                    created_at timestamp DEFAULT now() NOT NULL,
                    updated_at timestamp DEFAULT now() NOT NULL
                )
            `;
            log('已创建 studio_chat_settings 表', 'success');

            if (!DRY_RUN) await sql`
                CREATE UNIQUE INDEX IF NOT EXISTS studio_chat_settings_studio_user_idx
                ON studio_chat_settings(studio_id, user_id)
            `;
            log('已创建唯一索引 (studio_id, user_id)', 'success');
        } else {
            log('studio_chat_settings 已存在，跳过', 'info');
        }

        separator('Phase 7: userId vs studioId 身份管理');

        const fkName = 'feed_items_author_id_users_id_fk';
        const fkExist = await fkExists('feed_items', fkName);
        if (fkExist) {
            if (DRY_RUN) {
                log(`[DRY] ALTER TABLE feed_items DROP CONSTRAINT ${fkName}`, 'sql');
            } else {
                await sql`ALTER TABLE feed_items DROP CONSTRAINT IF EXISTS ${sql(fkName)}`;
                log(`已移除外键约束 ${fkName}`, 'success');
            }
        } else {
            log('feed_items.author_id 外键约束已不存在，跳过', 'info');
        }

        const studioConvs = await sql`
            SELECT c.id, c.target_id, s.id as studio_id
            FROM conversations c
            INNER JOIN studios s ON s.user_id = c.target_id
            WHERE c.target_type = 'studio'
              AND NOT EXISTS (
                SELECT 1 FROM studios s2 WHERE s2.id = c.target_id
              )
        `;
        if (studioConvs.length > 0) {
            if (DRY_RUN) {
                log(`[DRY] 将迁移 ${studioConvs.length} 条 studio 会话的 target_id（userId → studioId）`, 'sql');
                for (const conv of studioConvs) {
                    log(`  conversation ${conv.id}: ${conv.target_id} → ${conv.studio_id}`, 'sql');
                }
            } else {
                for (const conv of studioConvs) {
                    await sql`
                        UPDATE conversations
                        SET target_id = ${conv.studio_id}
                        WHERE id = ${conv.id}
                    `;
                }
                log(`已迁移 ${studioConvs.length} 条 studio 会话的 target_id`, 'success');
            }
        } else {
            log('无需迁移 studio 会话 target_id（已是 studioId 或无数据）', 'info');
        }

        separator('feed_items 新增列');

        if (!(await columnExists('feed_items', 'images'))) {
            const stmt = `ALTER TABLE feed_items ADD COLUMN images jsonb DEFAULT '[]'::jsonb`;
            if (DRY_RUN) {
                log(`[DRY] ${stmt}`, 'sql');
            } else {
                await sql.unsafe(stmt);
                log('feed_items.images 列已添加', 'success');
            }
        } else {
            log('feed_items.images 列已存在，跳过', 'info');
        }

        if (!(await columnExists('feed_items', 'product_ids'))) {
            const stmt = `ALTER TABLE feed_items ADD COLUMN product_ids jsonb DEFAULT '[]'::jsonb`;
            if (DRY_RUN) {
                log(`[DRY] ${stmt}`, 'sql');
            } else {
                await sql.unsafe(stmt);
                log('feed_items.product_ids 列已添加', 'success');
            }
        } else {
            log('feed_items.product_ids 列已存在，跳过', 'info');
        }

        if (!(await columnExists('feed_items', 'topics'))) {
            const stmt = `ALTER TABLE feed_items ADD COLUMN topics jsonb DEFAULT '[]'::jsonb`;
            if (DRY_RUN) {
                log(`[DRY] ${stmt}`, 'sql');
            } else {
                await sql.unsafe(stmt);
                log('feed_items.topics 列已添加', 'success');
            }
        } else {
            log('feed_items.topics 列已存在，跳过', 'info');
        }

        if (await columnExists('feed_items', 'image')) {
            const stmt = `ALTER TABLE feed_items ALTER COLUMN image DROP NOT NULL`;
            if (DRY_RUN) {
                log(`[DRY] ${stmt}`, 'sql');
            } else {
                try {
                    await sql.unsafe(stmt);
                    log('feed_items.image 列已改为可空', 'success');
                } catch {
                    log('feed_items.image 列已经是可空的，跳过', 'info');
                }
            }
        }

        separator('Step 14: system_settings 表');

        if (!(await tableExists('system_settings'))) {
            log('创建表: system_settings', 'sql');
            if (!DRY_RUN) {
                await sql`
                    CREATE TABLE system_settings (
                        id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                        key varchar(100) NOT NULL UNIQUE,
                        value jsonb NOT NULL,
                        description text,
                        updated_at timestamp DEFAULT NOW() NOT NULL
                    )
                `;
                await sql`CREATE INDEX idx_system_settings_key ON system_settings(key)`;
            }
            log('已创建 system_settings 表 + 索引', 'success');
        } else {
            log('system_settings 表已存在，跳过', 'info');
        }

        separator('Step 15: announcements 表');

        if (!(await tableExists('announcements'))) {
            log('创建表: announcements', 'sql');
            if (!DRY_RUN) {
                await sql`
                    CREATE TABLE announcements (
                        id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                        title varchar(200) NOT NULL,
                        content text NOT NULL,
                        type varchar(20) NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'warning', 'error')),
                        is_active boolean NOT NULL DEFAULT true,
                        sort_order integer NOT NULL DEFAULT 0,
                        created_at timestamp DEFAULT NOW() NOT NULL,
                        expires_at timestamp
                    )
                `;
                await sql`CREATE INDEX idx_announcements_is_active_sort_order ON announcements(is_active, sort_order)`;
                await sql`CREATE INDEX idx_announcements_expires_at ON announcements(expires_at)`;
            }
            log('已创建 announcements 表 + 索引', 'success');
        } else {
            log('announcements 表已存在，跳过', 'info');
        }

        separator('Step 16: style_reports 表');

        if (!(await tableExists('style_reports'))) {
            log('创建表: style_reports', 'sql');
            if (!DRY_RUN) {
                await sql`
                    CREATE TABLE style_reports (
                        id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        date_str varchar(10) NOT NULL,
                        style_label varchar(200) NOT NULL,
                        avg_vector jsonb NOT NULL,
                        analysis jsonb NOT NULL,
                        item_count text NOT NULL,
                        created_at timestamp DEFAULT NOW()
                    )
                `;
                await sql`CREATE UNIQUE INDEX idx_style_reports_user_date ON style_reports(user_id, date_str)`;
                await sql`CREATE INDEX idx_style_reports_user_id ON style_reports(user_id)`;
            }
            log('已创建 style_reports 表 + 索引', 'success');
        } else {
            log('style_reports 表已存在，跳过', 'info');
        }

        separator('Step 17: users 账号密码登录字段');

        if (!(await columnExists('users', 'account'))) {
            log('添加列: account varchar(50)', 'sql');
            if (!DRY_RUN) await sql`ALTER TABLE users ADD COLUMN account varchar(50)`;
            log('已添加 account 列', 'success');
        } else {
            log('account 已存在，跳过', 'info');
        }

        if (!(await columnExists('users', 'password_hash'))) {
            log('添加列: password_hash varchar(255)', 'sql');
            if (!DRY_RUN) await sql`ALTER TABLE users ADD COLUMN password_hash varchar(255)`;
            log('已添加 password_hash 列', 'success');
        } else {
            log('password_hash 已存在，跳过', 'info');
        }

        if (!DRY_RUN) {
            await sql`CREATE UNIQUE INDEX IF NOT EXISTS users_account_idx ON users(account) WHERE account IS NOT NULL`;
            await sql`ALTER TABLE users ALTER COLUMN phone DROP NOT NULL`;
        }
        log('已确保 users.account 唯一索引，phone 允许为空', 'success');

        separator('Step 18: outfits 搭配收藏表');

        if (!(await tableExists('outfits'))) {
            log('创建表: outfits', 'sql');
            if (!DRY_RUN) await sql`
                CREATE TABLE outfits (
                    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    reason text NOT NULL,
                    item_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
                    image_url text,
                    created_at timestamp DEFAULT now() NOT NULL
                )
            `;
            log('已创建 outfits 表', 'success');

            if (!DRY_RUN) await sql`
                CREATE INDEX IF NOT EXISTS outfits_user_id_idx ON outfits(user_id)
            `;
            log('已创建索引 (user_id)', 'success');
        } else {
            log('outfits 表已存在，跳过', 'info');
        }

        separator('Step 19: schedules 日程表');

        if (!(await tableExists('schedules'))) {
            log('创建表: schedules', 'sql');
            if (!DRY_RUN) await sql`
                CREATE TABLE schedules (
                    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    title varchar(200) NOT NULL,
                    date date NOT NULL,
                    start_time varchar(10),
                    end_time varchar(10),
                    type varchar(20) DEFAULT 'personal',
                    note text,
                    created_at timestamp DEFAULT now(),
                    updated_at timestamp DEFAULT now()
                )
            `;
            log('已创建 schedules 表', 'success');

            if (!DRY_RUN) await sql`
                CREATE INDEX IF NOT EXISTS schedules_user_date_idx ON schedules(user_id, date)
            `;
            log('已创建索引 (user_id, date)', 'success');
        } else {
            log('schedules 表已存在，跳过', 'info');
        }

        separator('全部迁移完成');

        if (DRY_RUN) {
            log('以上为预览的 SQL 语句，未执行任何更改', 'warn');
        } else {
            log('所有迁移步骤执行完毕', 'success');
        }

    } catch (err) {
        log(`迁移失败: ${(err as Error).message}`, 'error');
        console.error(err);
        process.exit(1);
    } finally {
        await sql.end();
    }
}

migrate();

import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from './schema/index.js';

const sql = postgres({
    host: process.env.PG_HOST,
    port: Number(process.env.PG_PORT) || 5432,
    database: process.env.PG_DATABASE,
    user: process.env.PG_USER,
    password: process.env.PG_PASSWORD,
    max: 10,
    onnotice: () => { },
    prepare: false,
});

export const db = drizzle(sql, { schema });

sql`SELECT user_id FROM studios LIMIT 0`.catch(() => { });

sql`SELECT 1`.then(async () => {
    console.log('PostgreSQL 已连接');
}).catch((err: Error) => {
    console.error('PostgreSQL 连接失败:', err.message);
});

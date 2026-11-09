import type { Config } from 'drizzle-kit';
import 'dotenv/config';

export default {
    schema: './src/repositories/schema/index.ts',
    out: './drizzle',
    dialect: 'postgresql',
    dbCredentials: {
        host: process.env.PG_HOST!,
        port: Number(process.env.PG_PORT) || 5432,
        database: process.env.PG_DATABASE!,
        user: process.env.PG_USER!,
        password: process.env.PG_PASSWORD!,
        ssl: false,
    },
} satisfies Config;

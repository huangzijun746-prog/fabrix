import Redis from 'ioredis';

const REDIS_CONFIG = {
    host: process.env.REDIS_HOST,
    port: Number(process.env.REDIS_PORT),
    password: process.env.REDIS_PASSWORD,
    retryStrategy(times: number) {
        return Math.min(times * 50, 2000);
    },
};

class RedisClient {
    private static instance: Redis;

    private constructor() { }

    public static getInstance(): Redis {
        if (!this.instance) {
            this.instance = new Redis(REDIS_CONFIG);
            this.instance.on('connect', () => {
                console.log('Redis已连接');
            });
            this.instance.on('error', (err) => {
                console.error('Redis Error:', err);
            });
        }
        return this.instance;
    }
}

export const redis = RedisClient.getInstance();
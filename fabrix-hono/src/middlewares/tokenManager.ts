/**
 * Token 管理中心
 */

import { sign, verify } from 'hono/jwt';
import crypto from 'crypto';
import type { Context, Next } from "hono";
import { redis } from "../repositories/redis-client.js";
import { db } from "../repositories/pg-client.js";
import { users } from "../repositories/schema/users.js";
import { eq } from "drizzle-orm";

interface JwtPayload {
    exp?: number;
    iat?: number;
    fng?: string;
    [key: string]: any;
}

class TokenManager {
    private keyBuffer: Buffer;
    private JWT_SECRET?: string;
    private REFRESH_SECRET?: string;
    constructor() {
        const encryptionKey = process.env.ENCRYPTION_KEY;
        const jwt_secret = process.env.JWT_SECRET || '';
        const jwt_refresh_secret = process.env.REFRESH_SECRET || '';

        if (!encryptionKey || !jwt_secret || !jwt_refresh_secret) {
            throw new Error('Environment variables (ENCRYPTION, SECRETS) are required');
        }

        this.JWT_SECRET = jwt_secret;
        this.REFRESH_SECRET = jwt_refresh_secret;
        this.keyBuffer = crypto.scryptSync(encryptionKey, 'static_salt', 32);
    }

    encryptPayload = (payload: object): string => {
        const iv = crypto.randomBytes(16);
        const cipher = crypto.createCipheriv('aes-256-cbc', this.keyBuffer, iv);
        let encrypted = cipher.update(JSON.stringify(payload));
        encrypted = Buffer.concat([encrypted, cipher.final()]);
        return iv.toString('hex') + ':' + encrypted.toString('hex');
    };

    decryptPayload = (text: string): object => {
        const [ivHex, encryptedHex] = text.split(':');
        const cipher = crypto.createDecipheriv('aes-256-cbc', this.keyBuffer, Buffer.from(ivHex, 'hex'));
        let decrypted = cipher.update(Buffer.from(encryptedHex, 'hex'));
        decrypted = Buffer.concat([decrypted, cipher.final()]);
        return JSON.parse(decrypted.toString());
    };

    generateToken = async (c: Context, payload: JwtPayload, accessExptime: number, refreshExptime: number):
        Promise<{ accessToken: string; refreshToken: string }> => {
        const fingerprint = this._generateFingerprint(c);
        const accessJti = crypto.randomUUID();
        const now = Math.floor(Date.now() / 1000);

        const refreshVersion = await redis.get(`user:refresh_version:${payload.uid}`);

        payload.fng = fingerprint;
        const userPayload = {
            data: this.encryptPayload({ ...payload, fng: fingerprint, jti: accessJti }),
            exp: now + accessExptime,
            iat: now
        };
        const accessToken = await sign(userPayload, this.JWT_SECRET!, 'HS256');
        const refreshPayload = {
            data: this.encryptPayload({ jti: `ref_${accessJti}`, userId: payload.uid, role: payload.role, refreshVersion: Number(refreshVersion) || 0 }),
            exp: now + refreshExptime,
            iat: now
        };
        const refreshToken = await sign(refreshPayload, this.REFRESH_SECRET!, 'HS256');
        return { accessToken, refreshToken };
    };

    authenticate = () => async (c: Context, next: Next) => {
        const authHeader = c.req.header("authorization");
        const token = authHeader?.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
        if (!token) {
            return c.json({ code: 401, message: "未授权" }, 401);
        }
        try {
            const decoded = await verify(token, this.JWT_SECRET!, 'HS256');
            const payload: JwtPayload = this.decryptPayload(decoded.data as string);

            const isBlacklisted = await redis.get(`blacklist:${payload.jti}`);
            if (isBlacklisted) return c.json({ code: 401, message: "已失效" }, 401);

            c.set('jwtPayload', payload);
            await next();
        } catch (err: object | any) {
            const msg = err.name === 'TokenExpiredError' ? "Token已过期" : "无效Token";
            return c.json({ code: 401, message: msg }, 401);
        }
    };

    refresh = async (c: Context, refreshToken: string): Promise<{
        tokens: { accessToken: string; refreshToken: string };
        user: { id: string; role: string };
    } | null> => {
        try {
            const decoded = await verify(refreshToken, this.REFRESH_SECRET!, 'HS256');
            const payload: JwtPayload = this.decryptPayload(decoded.data as string);

            if (!payload.userId) throw new Error('Invalid refresh payload');

            const savedVersion = await redis.get(`user:refresh_version:${payload.userId}`);
            const tokenVersion = (payload as any).refreshVersion ?? 0;
            if (savedVersion && Number(savedVersion) > tokenVersion) {
                return null;
            }

            const [dbUser] = await db
                .select({ id: users.id, role: users.role })
                .from(users)
                .where(eq(users.id, payload.userId))
                .limit(1);
            if (!dbUser) throw new Error('User not found');

            const userPayload = { uid: payload.userId, role: dbUser.role };
            const tokens = await this.generateToken(c, userPayload, 1800, 3600 * 24);
            return { tokens, user: { id: dbUser.id as string, role: (dbUser.role ?? 'user') as string } };
        } catch (err) {
            return null;
        }
    };

    _generateFingerprint = (c: Context): string => {
        const components = [
            c.req.header('user-agent'),
            c.req.header('accept-language'),
        ];
        return crypto.createHash('sha256').update(components.join('|')).digest('hex');
    };

    invalidateUser = async (token: string, uid: string): Promise<void> => {
        try {
            const decoded = await verify(token, this.JWT_SECRET!, 'HS256');
            const payload: JwtPayload = this.decryptPayload(decoded.data as string);
            if (payload.jti) {

                const ttl = (payload.exp ?? 0) - Math.floor(Date.now() / 1000);
                if (ttl > 0) {
                    await redis.set(`blacklist:${payload.jti}`, '1', 'EX', ttl);
                }
            }
        } catch { }

        await redis.incr(`user:refresh_version:${uid}`);
    };
}
export const tokenManager = new TokenManager();
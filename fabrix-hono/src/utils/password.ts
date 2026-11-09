import { scryptSync, randomBytes, timingSafeEqual } from 'crypto';

/** 生成 scrypt 加盐哈希，格式：salt:hash（hex） */
export function hashPassword(password: string): string {
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}

/** 校验密码是否与存储的哈希匹配 */
export function verifyPassword(password: string, stored: string | null): boolean {
    if (!stored) return false;
    const [salt, hash] = stored.split(':');
    if (!salt || !hash) return false;
    const hashed = scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(hash, 'hex');
    if (storedBuf.length !== hashed.length) return false;
    return timingSafeEqual(hashed, storedBuf);
}
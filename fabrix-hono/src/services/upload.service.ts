/**
 * 对象存储上传服务（阿里云 OSS）
 * 使用 OSS V1 签名直接 PUT Object，无需额外 SDK 依赖。
 * 上传对象默认带 x-oss-object-acl: public-read，保证前端可直接访问。
 */

import crypto from 'node:crypto';
import { BusinessException } from '../lib/exceptions.js';
import { logger } from '../lib/logger.js';

interface OssConfig {
    accessKeyId: string;
    accessKeySecret: string;
    bucket: string;
    endpoint: string;
}

function getConfig(): OssConfig {
    const accessKeyId = process.env.OSS_ACCESS_KEY_ID;
    const accessKeySecret = process.env.OSS_ACCESS_KEY_SECRET;
    const bucket = process.env.OSS_BUCKET;
    const region = process.env.OSS_REGION;
    const endpoint =
        process.env.OSS_ENDPOINT ||
        (region
            ? region.startsWith('oss-')
                ? `${region}.aliyuncs.com`
                : `oss-${region}.aliyuncs.com`
            : undefined);

    if (!accessKeyId || !accessKeySecret || !bucket || !endpoint) {
        throw new BusinessException(
            'OSS 未配置（需要 OSS_ACCESS_KEY_ID / OSS_ACCESS_KEY_SECRET / OSS_BUCKET / OSS_REGION）',
            500,
        );
    }
    return { accessKeyId, accessKeySecret, bucket, endpoint };
}

function buildObjectKey(filename?: string): string {
    const dir = (process.env.OSS_DIR ?? 'uploads').replace(/^\/+|\/+$/g, '');
    const extMatch = filename?.match(/\.[a-zA-Z0-9]+$/);
    const ext = extMatch ? extMatch[0].toLowerCase() : '.png';
    const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    return dir ? `${dir}/${name}` : name;
}

export default new class UploadService {
    async upload(file: File | Blob, filename?: string): Promise<string> {
        const { accessKeyId, accessKeySecret, bucket, endpoint } = getConfig();

        const key = buildObjectKey(filename);
        const contentType = (file as File).type || 'application/octet-stream';
        const date = new Date().toUTCString();
        const body = Buffer.from(await file.arrayBuffer());

        // 可选的 x-oss-* 头（如 OSS_OBJECT_ACL=public-read）；
        // 若 Bucket 开启了「阻止公共访问」则不要设置，改为把 Bucket 设为公共读。
        const ossHeaders: Record<string, string> = {};
        if (process.env.OSS_OBJECT_ACL) {
            ossHeaders['x-oss-object-acl'] = process.env.OSS_OBJECT_ACL;
        }
        const canonicalOssHeaders = Object.keys(ossHeaders)
            .sort()
            .map((k) => `${k.toLowerCase()}:${ossHeaders[k]}\n`)
            .join('');

        // OSS V1 签名
        const stringToSign = `PUT\n\n${contentType}\n${date}\n${canonicalOssHeaders}/${bucket}/${key}`;
        const signature = crypto
            .createHmac('sha1', accessKeySecret)
            .update(stringToSign)
            .digest('base64');

        const objectUrl = `https://${bucket}.${endpoint}/${encodeURI(key)}`;

        const res = await fetch(objectUrl, {
            method: 'PUT',
            headers: {
                'Authorization': `OSS ${accessKeyId}:${signature}`,
                'Content-Type': contentType,
                'Date': date,
                ...ossHeaders,
            },
            body,
        });

        if (!res.ok) {
            const text = await res.text().catch(() => '');
            logger.error({ status: res.status, body: text }, 'OSS 上传失败');
            throw new BusinessException(`图片上传失败 (${res.status})`, 500);
        }

        logger.info({ key, bucket }, 'OSS 上传成功');

        const base = (process.env.OSS_PUBLIC_BASE_URL || `https://${bucket}.${endpoint}`).replace(/\/+$/, '');
        return `${base}/${key}`;
    }
};
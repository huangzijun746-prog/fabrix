/**
 * 设置服务
 */
import { db } from '../repositories/pg-client.js';
import { systemSettings } from '../repositories/schema/system-settings.js';
import { BusinessException } from '../lib/exceptions.js';
import { eq, inArray } from 'drizzle-orm';

export default new class SettingsService {

    async getPublicSettings() {
        const keys = ['site_name', 'site_logo', 'site_description', 'registration_enabled', 'banners'] as const;
        const settings = await db
            .select()
            .from(systemSettings)
            .where(inArray(systemSettings.key, [...keys]));

        const result: Record<string, any> = {};
        for (const setting of settings) {
            result[setting.key] = setting.value;
        }
        return result;
    }

    async getAllSettings() {
        const settings = await db.select().from(systemSettings);
        const result: Record<string, any> = {};
        for (const setting of settings) {
            result[setting.key] = setting.value;
        }
        return result;
    }

    async updateSetting(key: string, value: any, description?: string) {
        const existing = await db
            .select({ id: systemSettings.id })
            .from(systemSettings)
            .where(eq(systemSettings.key, key))
            .limit(1);

        if (existing.length > 0) {
            await db.update(systemSettings)
                .set({ value, updatedAt: new Date() })
                .where(eq(systemSettings.id, existing[0].id));
        } else {
            await db.insert(systemSettings).values({ key, value, description });
        }

        return { key, value };
    }

    async batchUpdateSettings(updates: Record<string, any>) {
        for (const [key, value] of Object.entries(updates)) {
            await this.updateSetting(key, value);
        }
        return { success: true };
    }

    async initDefaultSettings() {
        const defaults: Record<string, { value: any; description: string }> = {
            site_name: { value: '衣见倾心', description: '站点名称' },
            site_logo: { value: '', description: '站点 Logo' },
            site_description: { value: 'AI 驱动的智能衣橱与穿搭推荐平台', description: '站点描述' },
            contact_email: { value: '', description: '联系邮箱' },
            contact_phone: { value: '', description: '联系电话' },
            registration_enabled: { value: true, description: '是否开放注册' },
            banners: { value: [], description: '轮播图配置' },
        };


        const existing = await db.select({ key: systemSettings.key }).from(systemSettings);
        const existingKeys = new Set(existing.map((e) => e.key));

        for (const [key, { value, description }] of Object.entries(defaults)) {
            if (!existingKeys.has(key)) {
                await db.insert(systemSettings).values({ key, value, description });
            }
        }

        // 品牌更名迁移：仅当库里仍是旧品牌名时才改写，避免覆盖管理员的后续自定义
        const LEGACY_BRANDS = ['FabriX', '织物矩阵'];
        for (const key of ['site_name', 'site_description'] as const) {
            const [row] = await db
                .select({ value: systemSettings.value })
                .from(systemSettings)
                .where(eq(systemSettings.key, key))
                .limit(1);
            if (row && LEGACY_BRANDS.includes(String(row.value))) {
                await this.updateSetting(key, defaults[key].value);
            }
        }
    }
}

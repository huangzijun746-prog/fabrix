/**
 * 系统设置
 */
import { Hono } from 'hono';
import SettingsService from '../services/settings.service.js';

const router = new Hono();

router.get('/public', async (c) => {
    const settings = await SettingsService.getPublicSettings();
    return c.json({ code: 0, data: settings });
});

export default router;

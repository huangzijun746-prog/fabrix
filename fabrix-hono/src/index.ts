import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import 'dotenv/config';

import ErrorManager from './lib/error.js';
import RouterMaster from './router/index.js';
import MiddlewareManager from './middlewares/index.js';
import SettingsService from './services/settings.service.js';

const app = new Hono()

// 中间件管理
MiddlewareManager(app).then(() => {
  console.log(`\u001b[32m中间件加载完成(Yes)\u001b\n`);
}).catch(() => {
  console.log(`\u001b[31m中间件加载失败\u001b\n`);
});
// 统一错误管理
ErrorManager(app).then(() => {
  console.log(`\u001b[32m统一错误处理加载完成(Yes)\u001b\n`);
}).catch(() => {
  console.log(`\u001b[31m中间件加载失败\u001b\n`);
})
// 路由管理
app.route('/api/v1', RouterMaster);

const port = process.env.PORT;
serve({ fetch: app.fetch, hostname: '0.0.0.0', port });
console.log(`\u001b[32m服务启动成功---端口: ${port}(Yes)\u001b[0m\n`);

SettingsService.initDefaultSettings()
  .then(() => console.log('\u001b[32m系统默认设置初始化完成\u001b[0m'))
  .catch((err) => console.error('\u001b[31m系统设置初始化失败\u001b[0m', err));

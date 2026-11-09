import { Hono } from 'hono';
import usersRouter from '../controller/user.controller.js';
import wardrobeRouter from '../controller/wardrobe.controller.js';
import feedRouter from '../controller/feed.controller.js';
import uploadRouter from '../controller/upload.controller.js';
import settingsRouter from '../controller/settings.controller.js';
import aiRouter from '../controller/ai.controller.js';

const RouterMaster = new Hono();

RouterMaster.route('/users', usersRouter);
RouterMaster.route('/wardrobe', wardrobeRouter);
RouterMaster.route('/feed', feedRouter);
RouterMaster.route('/upload', uploadRouter);
RouterMaster.route('/settings', settingsRouter);
RouterMaster.route('/ai', aiRouter);

export default RouterMaster;
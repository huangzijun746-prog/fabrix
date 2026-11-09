/**
 * 图片上传接口
 */
import { Hono } from 'hono';
import UploadService from '../services/upload.service.js';
import { tokenManager } from '../middlewares/tokenManager.js';
import { BusinessException } from '../lib/exceptions.js';

const uploadRouter = new Hono();

uploadRouter.post('/image', tokenManager.authenticate(), async (c) => {
    const body = await c.req.parseBody();
    const file = body['file'];
    if (!file || typeof file === 'string') {
        throw new BusinessException('请上传图片文件', 400);
    }
    const url = await UploadService.upload(file as File);
    return c.resOk({ url }, '上传成功');
});

export default uploadRouter;

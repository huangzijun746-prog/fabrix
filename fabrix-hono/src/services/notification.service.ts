/**
 * 系统通知服务
 */
import { db } from '../repositories/pg-client.js';
import { notifications } from '../repositories/schema/users.js';
import { redis } from '../repositories/redis-client.js';
import type { NotificationType } from '../types/api.js';

const NOTIF_UNREAD_KEY = (userId: string) => `notif:unread:${userId}`;

export type NotificationDTO = {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  content: string | null;
  avatar: string | null;
  targetId: string | null;
  targetType: string | null;
  read: boolean;
  createdAt: Date;
};


async function createNotification(data: {
  userId: string;
  type: NotificationType;
  title: string;
  content?: string;
  avatar?: string;
  targetId?: string;
  targetType?: string;
}): Promise<NotificationDTO> {
  const [notif] = await db.insert(notifications).values({
    userId: data.userId,
    type: data.type,
    title: data.title,
    content: data.content ?? null,
    avatar: data.avatar ?? null,
    targetId: data.targetId ?? null,
    targetType: data.targetType ?? null,
    read: false,
  }).returning();


  await redis.del(NOTIF_UNREAD_KEY(data.userId));

  return notif as NotificationDTO;
}

/**
 * 即时通知：写入 DB
 *
 * 用法示例：
 *   await notify('like', receiverId, {
 *     actorName: '小红', actorAvatar: '...',
 *     targetTitle: '我的穿搭分享', targetId: postId, targetType: 'feed',
 *   });
 */
export async function notify(
  type: NotificationType,
  receiverId: string,
  data: {
    actorName: string;
    actorAvatar?: string;
    targetTitle?: string;
    targetId?: string;
    targetType?: 'feed' | 'comment' | 'user';
    content?: string;
  }
): Promise<void> {

  const titles: Record<NotificationType, string> = {
    like: data.actorName && data.targetTitle
      ? `${data.actorName} 赞了你的帖子「${data.targetTitle}」`
      : `${data.actorName} 赞了你`,
    comment: data.actorName && data.targetTitle
      ? `${data.actorName} 评论了你的帖子「${data.targetTitle}」`
      : `${data.actorName} 评论了你`,
    follow: `${data.actorName} 关注了你`,
    new_post: data.targetTitle
      ? `${data.actorName} 发布了新帖「${data.targetTitle}」`
      : `${data.actorName} 发布了新帖`,
    system: data.content ?? '系统通知',
    message: `${data.actorName} 发来了私信`,
  };

  const title = titles[type] ?? `${data.actorName} 通知你`;

  try {

    await createNotification({
      userId: receiverId,
      type,
      title,
      content: data.content,
      avatar: data.actorAvatar,
      targetId: data.targetId,
      targetType: data.targetType,
    });
  } catch (err) {

    console.error(`[通知] 推送失败 (${type} → ${receiverId}):`, err);
  }
}

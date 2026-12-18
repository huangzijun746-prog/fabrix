import { api } from "@/lib/http";
import type { PaginationParams } from "./types";

export type NotificationType =
  | "like"
  | "comment"
  | "follow"
  | "new_post"
  | "system"
  | "message";

export type NotificationFilter =
  | "all"
  | "unread"
  | "like"
  | "comment"
  | "follow"
  | "new_post";

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  content: string | null;
  avatar: string | null;
  targetId: string | null;
  targetType: string | null;
  read: boolean;
  createdAt: string | null;
}

export interface NotificationListResponse {
  items: NotificationItem[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
  unreadCount: number;
}

/** 获取当前用户未读通知数（静默查询，不弹错误 toast） */
export async function getUnreadNotificationCount(): Promise<number> {
  const res = await api.get<{ count: number }>(
    "/v1/notifications/unread-count",
    { silent: true }
  );
  return res?.count ?? 0;
}

/** 分页获取通知列表 */
export async function getNotifications(
  params?: PaginationParams & { filter?: NotificationFilter }
): Promise<NotificationListResponse> {
  const query = new URLSearchParams();
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v != null) query.set(k, String(v));
    });
  }
  const qs = query.toString();
  return api.get<NotificationListResponse>(
    `/v1/notifications${qs ? "?" + qs : ""}`
  );
}

/** 标记单条通知已读 */
export async function markNotificationRead(id: string): Promise<void> {
  await api.patch(`/v1/notifications/${id}/read`, undefined, { silent: true });
}

/** 全部通知标记已读 */
export async function markAllNotificationsRead(): Promise<{ updated: number }> {
  return api.post<{ updated: number }>("/v1/notifications/read-all");
}

/** 删除单条通知 */
export async function deleteNotificationItem(id: string): Promise<void> {
  await api.delete(`/v1/notifications/${id}`);
}

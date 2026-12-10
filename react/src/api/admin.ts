/**
 * 后台管理 API —— 全部需要管理员身份（后端 @RequireRole("admin") 校验）。
 * 角色以服务端数据库为准，前端 role 仅用于入口显影。
 */
import { api } from "@/lib/http";

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface AdminMe {
  id: string;
  role: string;
  superAdmin: boolean;
  nickname?: string | null;
  avatar?: string | null;
  account?: string | null;
}

export interface AdminUser {
  id: string;
  account: string | null;
  phone: string | null;
  nickname: string | null;
  avatar: string | null;
  bio: string | null;
  role: "user" | "studio" | "admin";
  isSuperAdmin: boolean;
  isActive: boolean;
  lastIp: string | null;
  createdAt: string | null;
}

export interface AdminPost {
  id: string;
  authorId: string;
  image: string | null;
  images: string[];
  tag: string;
  title: string;
  desc: string | null;
  likes: number;
  comments: number;
  collects: number;
  views: number;
  hidden: boolean;
  isDeleted: boolean;
  publishedAt: string | null;
  createdAt: string | null;
  author: { id: string; name: string; isStudio: boolean };
}

export interface AdminComment {
  id: string;
  feedItemId: string;
  userId: string;
  parentId: string | null;
  content: string;
  likes: number;
  isDeleted: boolean;
  createdAt: string | null;
  userName: string | null;
}

export interface AdminReport {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: "feed" | "comment" | "user";
  targetId: string;
  reason: string;
  description: string | null;
  status: "pending" | "approved" | "rejected";
  handlerId: string | null;
  handledAt: string | null;
  createdAt: string | null;
  targetSummary: string;
  sideEffects?: string[];
}

export const getAdminMe = () => api.get<AdminMe>("/v1/admin/me");

/* ── 用户 ─────────────────────────────────── */

export const listAdminUsers = (params: {
  keyword?: string;
  page?: number;
  pageSize?: number;
}) => api.get<PageResult<AdminUser>>("/v1/admin/users", { params });

export const updateUserStatus = (id: string, isActive: boolean) =>
  api.patch<AdminUser>(`/v1/admin/users/${id}/status`, { isActive });

export const updateUserRole = (id: string, role: string) =>
  api.patch<AdminUser>(`/v1/admin/users/${id}/role`, { role });

/** 授予 / 撤销超级管理员标记（仅超级管理员可调用） */
export const updateUserSuperAdmin = (id: string, enabled: boolean) =>
  api.patch<AdminUser>(`/v1/admin/users/${id}/super-admin`, { enabled });

/* ── 邀请码（仅超级管理员） ───────────────── */

export type InviteStatus = "active" | "used" | "revoked" | "expired";

export interface AdminInvite {
  id: string;
  createdBy: string;
  createdByName: string | null;
  expiresAt: string | null;
  usedAt: string | null;
  usedBy: string | null;
  usedByName: string | null;
  revokedAt: string | null;
  createdAt: string | null;
  status: InviteStatus;
}

export const listAdminInvites = (params: {
  page?: number;
  pageSize?: number;
}) => api.get<PageResult<AdminInvite>>("/v1/admin/invites", { params });

/** 明文邀请码仅在本次响应中出现，后端不存明文 */
export const createAdminInvite = (expiresInDays?: number) =>
  api.post<{ id: string; code: string; expiresAt: string }>(
    "/v1/admin/invites",
    expiresInDays ? { expiresInDays } : {},
  );

export const revokeAdminInvite = (id: string) =>
  api.post<AdminInvite>(`/v1/admin/invites/${id}/revoke`);

/* ── C 端兑换邀请码 ───────────────────────── */

export const redeemAdminInvite = (code: string) =>
  api.post<{ role: string; nickname: string | null; inviteId: string }>(
    "/v1/users/me/redeem-admin-invite",
    { code },
  );

/* ── 内容 ─────────────────────────────────── */

export const listAdminPosts = (params: {
  keyword?: string;
  page?: number;
  pageSize?: number;
}) => api.get<PageResult<AdminPost>>("/v1/admin/feed/items", { params });

export const updateAdminPost = (
  id: string,
  patch: { hidden?: boolean; deleted?: boolean },
) => api.patch<AdminPost>(`/v1/admin/feed/items/${id}`, patch);

export const listAdminComments = (params: {
  keyword?: string;
  page?: number;
  pageSize?: number;
}) => api.get<PageResult<AdminComment>>("/v1/admin/comments", { params });

export const listPostComments = (
  postId: string,
  params?: { page?: number; pageSize?: number },
) =>
  api.get<{ items: AdminComment[]; page: number; pageSize: number }>(
    `/v1/admin/feed/items/${postId}/comments`,
    { params },
  );

export const updateAdminComment = (id: string, deleted: boolean) =>
  api.patch<AdminComment>(`/v1/admin/comments/${id}`, undefined, {
    params: { deleted: String(deleted) },
  });

/* ── 举报 ─────────────────────────────────── */

export const listAdminReports = (params: {
  status?: string;
  page?: number;
  pageSize?: number;
}) => api.get<PageResult<AdminReport>>("/v1/admin/reports", { params });

export const handleAdminReport = (
  id: string,
  body: {
    status: "approved" | "rejected";
    action?: "none" | "hide" | "delete";
  },
) => api.patch<AdminReport>(`/v1/admin/reports/${id}`, body);

/* ── C 端举报提交 ─────────────────────────── */

export const submitReport = (
  targetId: string,
  body: {
    targetType: "feed" | "comment" | "user";
    reason: string;
    description?: string;
  },
) =>
  api.post<{ id: string; status: string }>(
    `/v1/users/${targetId}/report`,
    body,
  );

/* ── 操作日志 ─────────────────────────────── */

export interface AdminLogEntry {
  id: string;
  adminId: string;
  adminName: string | null;
  adminAccount: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  oldValue: Record<string, unknown> | string | null;
  newValue: Record<string, unknown> | string | null;
  ip: string | null;
  userAgent: string | null;
  createdAt: string | null;
}

export const listAdminLogs = (params: {
  keyword?: string;
  page?: number;
  pageSize?: number;
}) => api.get<PageResult<AdminLogEntry>>("/v1/admin/logs", { params });

/* ── 系统设置 ─────────────────────────────── */

export interface AdminSettings {
  registrationEnabled: boolean;
  siteName: string;
  siteDescription: string;
}

export const getAdminSettings = () =>
  api.get<AdminSettings>("/v1/admin/settings");

export const updateAdminSetting = (key: string, value: unknown) =>
  api.patch<AdminSettings>(`/v1/admin/settings/${key}`, { value });

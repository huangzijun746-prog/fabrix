/**
 * 后台登录 / 身份 API。
 * 只提供后台需要的两个能力：账号密码登录 + 管理员身份自检。
 */
import { api } from "@/lib/http";
import { useAuthStore } from "@/store/auth";

export interface AdminMe {
  id: string;
  role: string;
  superAdmin: boolean;
  nickname?: string | null;
  avatar?: string | null;
  account?: string | null;
}

export interface LoginResponse {
  uid: string;
  token: { accessToken: string; refreshToken: string };
}

/** 账号密码登录（与 C 端共用同一套账号体系，但后台自己做角色校验） */
export async function loginAdmin(account: string, password: string) {
  const res = await api.post<LoginResponse>(
    "/v1/users/login/password",
    { account, password },
    { skipAuth: true },
  );

  // 先确认这个账号确实是管理员，否则不写入登录态
  const me = await api.get<AdminMe>("/v1/admin/me", {
    headers: { Authorization: `Bearer ${res.token.accessToken}` },
  });

  if (me.role !== "admin") {
    throw new Error("该账号没有后台权限");
  }

  useAuthStore.getState().setAuth(res.token, {
    id: me.id,
    nickname: me.nickname ?? null,
    account: me.account ?? account,
    avatar: me.avatar ?? null,
    role: "admin",
    superAdmin: me.superAdmin,
  });

  return me;
}

/** 退出：通知服务端吊销 token，再清本地登录态 */
export async function logoutAdmin() {
  try {
    await api.post("/v1/users/me/logout", undefined, { silent: true });
  } catch {
    /* 忽略：本地状态照样清除 */
  }
  useAuthStore.getState().clearAuth();
}

export async function getAdminMe(): Promise<AdminMe> {
  return api.get<AdminMe>("/v1/admin/me");
}

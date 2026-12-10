import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * 后台的登录态 —— 与用户端完全隔离。
 *
 * 独立的 localStorage 键（fabrix-admin-auth），因此：
 * - 前后台可以同时登录不同账号，互不影响；
 * - 后台可单独部署到独立域名 / 端口，C 端会话不会泄漏进后台。
 *
 * 注意：这里的 role / superAdmin 只是界面显影提示，
 * 真正的权限判断始终由后端 @RequireRole 以数据库为准。
 */
const AUTH_KEY = "fabrix-admin-auth";

export interface AdminAuthUser {
  id: string;
  nickname: string | null;
  account: string | null;
  avatar?: string | null;
  role: "admin";
  superAdmin: boolean;
}

interface AdminAuthState {
  token: string | null;
  refreshToken: string | null;
  user: AdminAuthUser | null;
  isLoggedIn: boolean;
  setAuth: (
    tokens: { accessToken: string; refreshToken: string },
    user: AdminAuthUser,
  ) => void;
  clearAuth: () => void;
}

export function clearAuthStorage() {
  localStorage.removeItem(AUTH_KEY);
}

export const useAuthStore = create<AdminAuthState>()(
  persist(
    (set) => ({
      token: null,
      refreshToken: null,
      user: null,
      isLoggedIn: false,
      setAuth: (tokens, user) =>
        set({
          token: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          user,
          isLoggedIn: true,
        }),
      clearAuth: () => {
        clearAuthStorage();
        set({ token: null, refreshToken: null, user: null, isLoggedIn: false });
      },
    }),
    { name: AUTH_KEY },
  ),
);

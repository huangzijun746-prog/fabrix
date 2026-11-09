import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useCacheStore } from "./cache";

const AUTH_KEY = "fabrix-auth";

export interface AuthUser {
  id: string;
  nickname: string | null;
  phone: string | null;
  avatar?: string | null;
  role?: "user" | "studio" | "admin";
  // 人体数据
  height?: number | null;
  weight?: number | null;
  bust?: number | null;
  waist?: number | null;
  hip?: number | null;
}

interface AuthState {
  token: string | null;          // accessToken
  refreshToken: string | null;
  user: AuthUser | null;
  isLoggedIn: boolean;
  setAuth: (tokens: { accessToken: string; refreshToken: string }, user: AuthUser) => void;
  updateUser: (patch: Partial<AuthUser>) => void;
  clearAuth: () => void;
}

// 统一清除 auth localStorage（http.ts 和 store 共同使用）
export function clearAuthStorage() {
  localStorage.removeItem(AUTH_KEY);
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      refreshToken: null,
      user: null,
      isLoggedIn: false,
      setAuth: (tokens, user) =>
        set({ token: tokens.accessToken, refreshToken: tokens.refreshToken, user, isLoggedIn: true }),
      updateUser: (patch) =>
        set((state) => ({ user: state.user ? { ...state.user, ...patch } : state.user })),
      // 直接清除 localStorage，确保 http.ts 的 getToken() 立即生效
      clearAuth: () => {
        clearAuthStorage();
        // 清除内存缓存（今日精选、天气、日程等用户相关数据），防止切换账号残留
        useCacheStore.getState().clear();
        set({ token: null, refreshToken: null, user: null, isLoggedIn: false });
      },
    }),
    { name: AUTH_KEY }
  )
);

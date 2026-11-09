/**
 * 通用缓存 Store — 带 TTL 的内存缓存
 * 用于避免重复请求，路由切换时数据不丢失
 */

import { create } from "zustand";

interface CacheEntry<T> {
  data: T;
  cachedAt: number;
  ttl: number; // ms
}

interface CacheState {
  store: Record<string, CacheEntry<unknown>>;
  get: <T>(key: string) => T | null;
  set: <T>(key: string, data: T, ttl?: number) => void;
  invalidate: (key: string) => void;
  invalidatePrefix: (prefix: string) => void;
  clear: () => void;
}

/** 默认 TTL: 5 分钟 */
const DEFAULT_TTL = 5 * 60 * 1000;

export const useCacheStore = create<CacheState>()((set, get) => ({
  store: {},

  get: <T>(key: string): T | null => {
    const entry = get().store[key] as CacheEntry<T> | undefined;
    if (!entry) return null;
    if (Date.now() - entry.cachedAt > entry.ttl) {
      // expired — clean up
      set((s) => {
        const next = { ...s.store };
        delete next[key];
        return { store: next };
      });
      return null;
    }
    return entry.data;
  },

  set: <T>(key: string, data: T, ttl = DEFAULT_TTL) =>
    set((s) => ({
      store: {
        ...s.store,
        [key]: { data, cachedAt: Date.now(), ttl },
      },
    })),

  invalidate: (key) =>
    set((s) => {
      const next = { ...s.store };
      delete next[key];
      return { store: next };
    }),

  invalidatePrefix: (prefix) =>
    set((s) => {
      const next = { ...s.store };
      Object.keys(next)
        .filter((k) => k.startsWith(prefix))
        .forEach((k) => delete next[k]);
      return { store: next };
    }),

  clear: () => set({ store: {} }),
}));

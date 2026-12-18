import { create } from "zustand";
import { getUnreadNotificationCount } from "@/api/notification";

interface NotificationState {
  unreadCount: number;
  lastFetchedAt: number;
  setUnreadCount: (count: number) => void;
  decrementUnread: (by?: number) => void;
  clearUnread: () => void;
  fetchUnreadCount: (force?: boolean) => Promise<void>;
}

const MIN_INTERVAL_MS = 10_000;
let inflight: Promise<void> | null = null;

export const useNotificationStore = create<NotificationState>()((set, get) => ({
  unreadCount: 0,
  lastFetchedAt: 0,

  setUnreadCount: (count) =>
    set({ unreadCount: Math.max(0, count), lastFetchedAt: Date.now() }),

  decrementUnread: (by = 1) =>
    set((s) => ({ unreadCount: Math.max(0, s.unreadCount - by) })),

  clearUnread: () => set({ unreadCount: 0 }),

  fetchUnreadCount: async (force = false) => {
    const now = Date.now();
    if (!force && now - get().lastFetchedAt < MIN_INTERVAL_MS) return;
    if (inflight) return inflight;

    inflight = getUnreadNotificationCount()
      .then((count) => {
        set({ unreadCount: Math.max(0, count), lastFetchedAt: Date.now() });
      })
      .catch(() => {
        // 静默忽略后台轮询失败
      })
      .finally(() => {
        inflight = null;
      });

    return inflight;
  },
}));

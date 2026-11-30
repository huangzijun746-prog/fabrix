import { create } from "zustand";

interface LikeState {
  liked: boolean;
  likes: number;
}

interface FeedLikeStore {
  map: Record<string, LikeState>;
  seed: (id: string, liked: boolean, likes: number) => void;
  seedMany: (items: { id: string; liked?: boolean; likes: number }[]) => void;
  toggle: (id: string) => LikeState;
  sync: (id: string, liked: boolean, likes: number) => void;
  get: (id: string) => LikeState | undefined;
}

export const useFeedLikeStore = create<FeedLikeStore>()((set, get) => ({
  map: {},

  seed: (id, liked, likes) =>
    set((s) => (s.map[id] ? s : { map: { ...s.map, [id]: { liked, likes } } })),

  seedMany: (items) =>
    set((s) => {
      const next = { ...s.map };
      for (const item of items) {
        next[item.id] = { liked: item.liked ?? false, likes: item.likes };
      }
      return { map: next };
    }),

  toggle: (id) => {
    const cur = get().map[id];
    const next = cur
      ? { liked: !cur.liked, likes: cur.likes + (cur.liked ? -1 : 1) }
      : { liked: true, likes: 1 };
    set((s) => ({ map: { ...s.map, [id]: next } }));
    return next;
  },

  sync: (id, liked, likes) =>
    set((s) => ({ map: { ...s.map, [id]: { liked, likes } } })),

  get: (id) => get().map[id],
}));

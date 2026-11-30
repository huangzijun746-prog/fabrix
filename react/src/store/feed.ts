/**
 * Feed Store — UI 交互状态（非缓存数据）
 * 数据层由 hooks/use-feed.ts 管理，此处只存 UI 状态
 */

import { create } from "zustand";

interface FeedUIState {
  activeTab: number;
  setActiveTab: (tab: number) => void;
}

export const useFeedStore = create<FeedUIState>()((set) => ({
  activeTab: 0,
  setActiveTab: (tab) => set({ activeTab: tab }),
}));

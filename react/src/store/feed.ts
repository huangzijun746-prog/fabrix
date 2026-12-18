/**
 * Feed Store — UI 交互状态（非缓存数据）
 * 数据层由 hooks/use-feed.ts 管理，此处只存 UI 状态
 */

import { create } from "zustand";

export type FeedTabKey = "all" | "trend" | "minimal" | "street" | "office";

interface FeedUIState {
  activeTab: FeedTabKey;
  keyword: string;
  setActiveTab: (tab: FeedTabKey) => void;
  setKeyword: (keyword: string) => void;
}

export const useFeedStore = create<FeedUIState>()((set) => ({
  activeTab: "all",
  keyword: "",
  setActiveTab: (tab) => set({ activeTab: tab }),
  setKeyword: (keyword) => set({ keyword }),
}));

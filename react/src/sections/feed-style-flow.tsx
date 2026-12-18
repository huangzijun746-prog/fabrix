/**
 * FeedStyleFlow — 风格流瀑布流区块
 * 响应式列数：2(xs/sm) → 3(md) → 4(lg) → 5(xl)
 * 数据层：useFeedItems hook（支持频道 Tab 筛选、关键词/话题搜索、真分页加载更多）
 */

import { RefreshCw, Plus, Search, X, Loader2, Sparkles } from "lucide-react";
import { useState, useEffect } from "react";
import { useFeedStore, type FeedTabKey } from "@/store/feed";
import { useFeedItems } from "@/hooks/use-feed";
import StyleCard from "@/components/feed/style-card";
import PublishModal from "@/components/feed/publish-modal";
import type { FeedItem } from "@/api/types";

const TABS: { key: FeedTabKey; label: string }[] = [
  { key: "all", label: "推荐" },
  { key: "trend", label: "潮流" },
  { key: "minimal", label: "极简" },
  { key: "street", label: "街头" },
  { key: "office", label: "通勤" },
];

// ── Skeleton Card ─────────────────────────────────────────────
function SkeletonCard({ offset }: { offset?: boolean }) {
  return (
    <div className={`rounded-2xl overflow-hidden bg-neutral-100 animate-pulse ${offset ? "mt-5" : ""}`}>
      <div className="aspect-[3/4]" />
      <div className="p-3 space-y-2">
        <div className="h-3 bg-neutral-200 rounded-full w-3/4" />
        <div className="h-2.5 bg-neutral-100 rounded-full w-full" />
        <div className="h-2.5 bg-neutral-100 rounded-full w-2/3" />
        <div className="flex items-center gap-2 pt-1">
          <div className="w-6 h-6 rounded-full bg-neutral-200" />
          <div className="h-2.5 bg-neutral-100 rounded-full w-16" />
        </div>
      </div>
    </div>
  );
}

// ── 响应式瀑布流网格 ─────────────────────────────────────────
function MasonryGrid({
  items,
  onTopicClick,
}: {
  items: FeedItem[];
  onTopicClick: (topic: string) => void;
}) {
  return (
    <div className="columns-2 sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5 gap-3 space-y-0">
      {items.map((item) => (
        <div key={item.id} className="mb-3 break-inside-avoid">
          <StyleCard item={item} onTopicClick={onTopicClick} />
        </div>
      ))}
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="columns-2 sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5 gap-3">
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} className="mb-3 break-inside-avoid">
          <SkeletonCard />
        </div>
      ))}
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────

export default function FeedStyleFlow() {
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const { activeTab, keyword, setActiveTab, setKeyword } = useFeedStore();
  const [searchInput, setSearchInput] = useState(keyword);

  // 同步外部点击 #话题 带来的 keyword 变化
  useEffect(() => {
    setSearchInput(keyword);
  }, [keyword]);

  // 输入防抖 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== keyword) {
        setKeyword(searchInput);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, keyword, setKeyword]);

  const {
    data: items,
    total,
    loading,
    loadingMore,
    error,
    hasMore,
    loadMore,
    refresh,
  } = useFeedItems(activeTab, keyword);

  const handlePublishSuccess = () => {
    refresh(true);
  };

  const handleTopicClick = (topic: string) => {
    const next = `#${topic}`;
    setSearchInput(next);
    setKeyword(next);
  };

  const handleClearFilters = () => {
    setActiveTab("all");
    setSearchInput("");
    setKeyword("");
  };

  const isFiltered = activeTab !== "all" || keyword.trim().length > 0;

  return (
    <section id="feed-style-flow" className="pb-28 lg:pb-10">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-baseline gap-2">
          <h3 className="text-base font-semibold text-neutral-900 tracking-tight">时尚社区</h3>
          {!loading && total > 0 && (
            <span className="text-[11px] text-neutral-400">{total} 篇灵感</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPublishOpen(true)}
            className="flex items-center gap-1.5 text-xs bg-neutral-900 text-white px-3 py-1.5 rounded-full hover:bg-neutral-800 transition-colors"
          >
            <Plus size={12} />
            发布
          </button>
          <button
            onClick={() => refresh(false)}
            disabled={loading}
            className="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-neutral-600 transition-colors disabled:opacity-50"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
            刷新
          </button>
        </div>
      </div>

      {/* Publish Modal */}
      <PublishModal
        isOpen={isPublishOpen}
        onClose={() => setIsPublishOpen(false)}
        onSuccess={handlePublishSuccess}
      />

      {/* Tab pills + Search bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
        <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-0.5">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`shrink-0 text-xs px-4 py-1.5 rounded-full font-medium transition-all ${
                activeTab === tab.key
                  ? "bg-neutral-900 text-white shadow-sm"
                  : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-60 shrink-0">
          <Search
            size={13}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
          />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="搜索穿搭、风格或 #话题…"
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-neutral-200/80 rounded-full outline-none focus:border-neutral-400 transition-colors placeholder:text-neutral-400 text-neutral-900"
          />
          {searchInput && (
            <button
              type="button"
              aria-label="清除搜索"
              onClick={() => {
                setSearchInput("");
                setKeyword("");
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="flex flex-col items-center justify-center py-16 text-neutral-400">
          <p className="text-sm">加载失败，请稍后重试</p>
          <button onClick={() => refresh(false)} className="mt-3 text-xs text-neutral-900 underline">
            重新加载
          </button>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !error && <SkeletonGrid />}

      {/* Empty state */}
      {!loading && !error && items.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-white/60 rounded-2xl border border-neutral-100">
          <div className="w-12 h-12 rounded-2xl bg-neutral-100 flex items-center justify-center mb-3">
            <Sparkles size={18} className="text-neutral-400" />
          </div>
          <p className="text-sm font-medium text-neutral-900">
            {isFiltered ? "当前筛选下暂无穿搭灵感" : "社区还没有穿搭动态"}
          </p>
          <p className="text-xs text-neutral-400 mt-1">
            {isFiltered
              ? "换个风格频道或关键词试试，也可以成为第一个分享该风格的人"
              : "点击右上角「发布」分享你的第一套穿搭吧"}
          </p>
          <div className="mt-4 flex items-center gap-2.5">
            {isFiltered && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="text-xs text-neutral-700 border border-neutral-200 bg-white rounded-full px-4 py-1.5 hover:border-neutral-400 transition-colors"
              >
                清除筛选
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsPublishOpen(true)}
              className="text-xs bg-neutral-900 text-white rounded-full px-4 py-1.5 hover:bg-neutral-800 transition-colors"
            >
              去发布穿搭
            </button>
          </div>
        </div>
      )}

      {/* Content */}
      {!loading && !error && items.length > 0 && (
        <>
          <MasonryGrid items={items} onTopicClick={handleTopicClick} />
          <div className="flex justify-center mt-8">
            {hasMore ? (
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="inline-flex items-center gap-1.5 text-xs text-neutral-600 hover:text-neutral-900 transition-colors border border-neutral-200 bg-white rounded-full px-5 py-2 hover:border-neutral-400 disabled:opacity-50"
              >
                {loadingMore && <Loader2 size={12} className="animate-spin" />}
                {loadingMore ? "加载中…" : "加载更多"}
              </button>
            ) : (
              <span className="text-[11px] text-neutral-300">
                已展示全部 {items.length} 篇穿搭
              </span>
            )}
          </div>
        </>
      )}
    </section>
  );
}

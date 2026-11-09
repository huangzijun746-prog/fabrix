/**
 * FeedStyleFlow — 风格流瀑布流区块
 * 响应式列数：1(xs) → 2(sm) → 3(md) → 4(lg) → 5(xl)
 * 数据层：useFeedItems hook（带缓存）
 */

import { RefreshCw, Plus } from "lucide-react";
import { useState } from "react";
import { useFeedStore } from "@/store/feed";
import { useFeedItems } from "@/hooks/use-feed";
import StyleCard from "@/components/feed/style-card";
import PublishModal from "@/components/feed/publish-modal";
import type { FeedItem } from "@/api/types";

const TABS = [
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
// 使用绝对列数分列渲染，通过 CSS columns 实现真正的瀑布流
// cols 由父层根据断点控制，单一渲染路径
function MasonryGrid({ items }: { items: FeedItem[] }) {
  return (
    <div
      className={
        "columns-2 sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5 gap-3 space-y-0"
      }
    >
      {items.map((item) => (
        <div key={item.id} className="mb-3 break-inside-avoid">
          <StyleCard item={item} />
        </div>
      ))}
    </div>
  );
}

function SkeletonGrid() {
  // 渲染足够多的骨架，CSS columns 自动分配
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
  const { activeTab, setActiveTab } = useFeedStore();
  const { data: items, loading, error, refresh } = useFeedItems(activeTab);

  const handlePublishSuccess = () => {
    refresh();
  };

  return (
    <section id="feed-style-flow" className="pb-28 lg:pb-10">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-semibold text-neutral-900 tracking-tight">时尚社区</h3>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPublishOpen(true)}
            className="flex items-center gap-1.5 text-xs bg-neutral-900 text-white px-3 py-1.5 rounded-full hover:bg-neutral-800 transition-colors"
          >
            <Plus size={12} />
            发布
          </button>
          <button
            onClick={refresh}
            className="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-neutral-600 transition-colors"
          >
            <RefreshCw size={12} />
            每小时更新
          </button>
        </div>
      </div>

      {/* Publish Modal */}
      <PublishModal
        isOpen={isPublishOpen}
        onClose={() => setIsPublishOpen(false)}
        onSuccess={handlePublishSuccess}
      />

      {/* Tab pills */}
      <div className="flex gap-2 overflow-x-auto scrollbar-hide mb-5 pb-0.5">
        {TABS.map((tab, i) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(i)}
            className={`shrink-0 text-xs px-4 py-1.5 rounded-full font-medium transition-all ${activeTab === i
                ? "bg-neutral-900 text-white shadow-sm"
                : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"
              }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Error */}
      {error && (
        <div className="flex flex-col items-center justify-center py-16 text-neutral-400">
          <p className="text-sm">加载失败，请稍后重试</p>
          <button onClick={refresh} className="mt-3 text-xs text-neutral-900 underline">
            重新加载
          </button>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !error && <SkeletonGrid />}

      {/* Content */}
      {!loading && !error && (
        <>
          <MasonryGrid items={items} />
          {items.length > 0 && (
            <div className="flex justify-center mt-8">
              <button
                onClick={refresh}
                className="text-xs text-neutral-400 hover:text-neutral-600 transition-colors border border-neutral-200 rounded-full px-5 py-2 hover:border-neutral-400"
              >
                加载更多
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

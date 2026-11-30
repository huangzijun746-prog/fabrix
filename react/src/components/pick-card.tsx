/**
 * PickCard — 横向滚动搭配卡片容器
 * 用于「AI 今日精选」等 AI 穿搭场景
 */
import { useRef, useEffect } from "react";
import { Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { OutfitItem } from "@/api/types";

const CATEGORY_MAP: Record<string, string> = {
  tops: "上装",
  bottoms: "下装",
  outerwear: "外套",
  dresses: "连衣裙",
  shoes: "鞋履",
  accessories: "配饰",
};

// ── useHorizontalScroll ───────────────────────────────────────
function useHorizontalScroll() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY === 0) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);
  return ref;
}

// ── PickItem ──────────────────────────────────────────────────
function formatPrice(n: number) {
  return `¥ ${n.toLocaleString("zh-CN")}`;
}

function PickItem({
  item,
  onClick,
  showPrice = true,
}: {
  item: OutfitItem;
  onClick: () => void;
  showPrice?: boolean;
}) {
  return (
    <div className="shrink-0 w-36 cursor-pointer group" onClick={onClick}>
      <div
        className="relative rounded-xl overflow-hidden aspect-[3/4] bg-neutral-50 transition-all duration-300 group-hover:-translate-y-1"
        style={{ boxShadow: "0 2px 8px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)" }}
      >
        <img
          src={item.image}
          alt={item.name}
          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/12 transition-colors duration-300 flex items-center justify-center">
          <Sparkles
            size={18}
            className="text-white drop-shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
          />
        </div>
      </div>
      <div className="mt-2.5 space-y-1">
        <span className="inline-block text-[10px] font-medium text-neutral-500 bg-neutral-50 border border-neutral-100 rounded-full px-2 py-0.5">
          {CATEGORY_MAP[item.label] || item.label}
        </span>
        <p className="text-xs font-medium text-neutral-900 leading-snug line-clamp-1">{item.name}</p>
        <p className="text-[10px] text-neutral-400 line-clamp-1">{item.desc}</p>
        {showPrice && <p className="text-xs font-semibold text-neutral-700">{formatPrice(item.price)}</p>}
      </div>
    </div>
  );
}

// ── PickCardIconBadge ─────────────────────────────────────────
export function PickCardIconBadge({
  Icon,
  dark,
  warm,
}: {
  Icon: LucideIcon;
  dark?: boolean;
  warm?: boolean;
}) {
  const bg = dark ? "bg-white/15" : warm ? "bg-white/25" : "bg-neutral-100";
  const color = dark || warm ? "text-white" : "text-neutral-600";
  return (
    <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${bg}`}>
      <Icon size={13} className={color} />
    </div>
  );
}

// ── PickCard ──────────────────────────────────────────────────
export interface PickCardProps {
  /** 卡片图标，推荐使用 PickCardIconBadge */
  icon: ReactNode;
  title: string;
  /** 右上角小标签 */
  badge: string;
  /** AI 说明文字 */
  reason: string | undefined;
  /** 搭配单品列表 */
  items: OutfitItem[] | undefined;
  loading: boolean;
  /** 底部操作区，由父组件定义按钮 */
  footer: ReactNode;
  /** 点击商品时的回调 */
  onItemClick: () => void;
  /** 是否显示价格，默认 true */
  showPrice?: boolean;
  /** Header 渐变 Tailwind class，如 "from-[#1a1a2e] via-[#2d2d44] to-[#1e1e32]" */
  headerGradient?: string;
  /** Header 文字颜色 class，默认 text-neutral-900 */
  headerTextColor?: string;
}

export function PickCard({
  icon, title, badge, reason, items, loading, footer, onItemClick,
  headerGradient, headerTextColor = "text-neutral-900", showPrice = true,
}: PickCardProps) {
  const scrollRef = useHorizontalScroll();
  const hasBg = Boolean(headerGradient);

  return (
    <div
      className="rounded-2xl overflow-hidden flex flex-col h-full"
      style={{
        background: "rgba(255,255,255,0.85)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        boxShadow: [
          "0 1px 0 0 rgba(255,255,255,0.9) inset",
          "0 -1px 0 0 rgba(0,0,0,0.04) inset",
          "0 4px 6px -1px rgba(0,0,0,0.04)",
          "0 12px 24px -4px rgba(0,0,0,0.07)",
          "0 32px 48px -8px rgba(0,0,0,0.05)",
        ].join(", "),
      }}
    >
      {/* Header */}
      <div
        className={`px-5 pt-5 pb-4 shrink-0 relative overflow-hidden ${hasBg ? `bg-gradient-to-br ${headerGradient}` : "border-b border-black/[0.04]"
          }`}
      >
        {hasBg && (
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
        )}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            {icon}
            <span className={`text-sm font-semibold tracking-tight ${headerTextColor}`}>{title}</span>
          </div>
          <span
            className={`text-[10px] rounded-full px-2.5 py-1 ${hasBg
              ? "text-white/70 bg-white/10 border border-white/15"
              : "text-neutral-400 bg-neutral-50 border border-black/[0.06]"
              }`}
          >
            {badge}
          </span>
        </div>
        <p className={`text-xs leading-relaxed ${hasBg ? "text-white/55" : "text-neutral-400"
          }`}>
          {reason ?? "AI 正在分析中…"}
        </p>
      </div>

      {/* Scroll list */}
      <div ref={scrollRef} className="flex-1 overflow-x-auto scrollbar-hide bg-white/60">
        {loading ? (
          <div className="flex gap-3 px-5 py-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="shrink-0 w-36 animate-pulse">
                <div className="aspect-[3/4] bg-neutral-100 rounded-xl" />
                <div className="mt-2 h-3 bg-neutral-100 rounded w-3/4" />
                <div className="mt-1 h-3 bg-neutral-100 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex gap-3 px-5 py-4">
            {items?.map((item) => (
              <PickItem key={item.id} item={item} onClick={onItemClick} showPrice={showPrice} />
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-5 pb-5 pt-1 shrink-0 bg-white/60 border-t border-black/[0.03]">
        {footer}
      </div>
    </div>
  );
}

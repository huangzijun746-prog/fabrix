/**
 * StyleCard — 风格流卡片组件
 * 用于瀑布流展示用户穿搭分享
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Heart, MessageCircle, Bookmark, Sparkles } from "lucide-react";
import { toggleLikeFeedItem, toggleCollectFeedItem } from "@/api/feed";
import { useFeedLikeStore } from "@/store/feed-like";
import type { FeedItem } from "@/api/types";

// ── Tag 样式映射 ──────────────────────────────────────────────
const TAG_STYLE: Record<FeedItem["tag"], string> = {
  "AI 生成": "bg-neutral-900 text-white",
  "AI 风格迁移": "bg-neutral-900 text-white",
  "社区穿搭": "bg-white/90 text-neutral-700",
};

function formatCount(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400000);
  if (d >= 30) return `${Math.floor(d / 30)} 个月前`;
  if (d >= 1) return `${d} 天前`;
  const h = Math.floor(diff / 3600000);
  if (h >= 1) return `${h} 小时前`;
  return "刚刚";
}

// ── Sub-components ────────────────────────────────────────────

function TagBadge({ tag }: { tag: FeedItem["tag"] }) {
  const isAI = tag !== "社区穿搭";
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full backdrop-blur-sm ${TAG_STYLE[tag]}`}>
      {isAI && <Sparkles size={8} />}
      {tag}
    </span>
  );
}

function AuthorRow({ author, publishedAt }: { author: FeedItem["author"]; publishedAt: string }) {
  const navigate = useNavigate();
  const handleAuthorClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(`/user/${author.id}`);
  };
  return (
    <div className="flex items-center gap-2 cursor-pointer" onClick={handleAuthorClick}>
      {
        author.avatar ? (
          <img
            src={author.avatar}
            alt={author.name}
            className="w-7 h-7 rounded-full object-cover"
          />
        ) : (
          <div className="w-7 h-7 rounded-full bg-neutral-100 flex items-center justify-center">
            <span className="text-xs font-medium text-neutral-600">{author.name?.[0] ?? "?"}</span>
          </div>
        )
      }
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-neutral-900 truncate leading-none hover:text-neutral-600 transition-colors">{author.name}</p>
        <p className="text-[10px] text-neutral-400 mt-0.5 leading-none">{timeAgo(publishedAt)}</p>
      </div>
    </div>
  );
}

function ActionBar({
  item, liked, localLikes, localCollects, onLike, onCollect, collected,
}: {
  item: FeedItem;
  liked: boolean;
  localLikes: number;
  localCollects: number;
  collected: boolean;
  onLike: (e: React.MouseEvent) => void;
  onCollect: (e: React.MouseEvent) => void;
}) {
  return (
    <div className="flex items-center justify-between pt-2">
      <div className="flex items-center gap-3">
        <button
          onClick={onLike}
          className="flex items-center gap-1 group"
          aria-label="点赞"
        >
          <Heart
            size={14}
            className={`transition-all ${liked
              ? "fill-red-500 stroke-red-500"
              : "stroke-neutral-400 group-hover:stroke-red-400"
              }`}
          />
          <span className={`text-[11px] tabular-nums transition-colors ${liked ? "text-red-500" : "text-neutral-400"
            }`}>
            {formatCount(localLikes)}
          </span>
        </button>
        <button className="flex items-center gap-1 group" aria-label="评论">
          <MessageCircle size={14} className="stroke-neutral-400 group-hover:stroke-neutral-600 transition-colors" />
          <span className="text-[11px] text-neutral-400 tabular-nums">{formatCount(item.comments)}</span>
        </button>
      </div>
      <button
        onClick={onCollect}
        className="flex items-center gap-1 group"
        aria-label="收藏"
      >
        <Bookmark
          size={14}
          className={`transition-all ${collected
            ? "fill-neutral-900 stroke-neutral-900"
            : "stroke-neutral-400 group-hover:stroke-neutral-600"
            }`}
        />
        <span className={`text-[11px] tabular-nums ${collected ? "text-neutral-900" : "text-neutral-400"
          }`}>
          {formatCount(localCollects)}
        </span>
      </button>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────

interface StyleCardProps {
  item: FeedItem;
  /** 点击卡片回调（可扩展为打开详情弹窗）*/
  onClick?: (item: FeedItem) => void;
  /** 点击卡片上的 #话题 标签筛选 */
  onTopicClick?: (topic: string) => void;
}

export default function StyleCard({ item, onClick, onTopicClick }: StyleCardProps) {
  const navigate = useNavigate();
  const store = useFeedLikeStore();
  const likeState = store.get(item.id);
  const liked = likeState?.liked ?? item.liked ?? false;
  const localLikes = likeState?.likes ?? item.likes;
  const [collected, setCollected] = useState(Boolean(item.collected));
  const [localCollects, setLocalCollects] = useState(item.collects ?? 0);

  useEffect(() => {
    setCollected(Boolean(item.collected));
    setLocalCollects(item.collects ?? 0);
  }, [item.id, item.collected, item.collects]);

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const prev = { liked, likes: localLikes };
    store.toggle(item.id);
    try {
      const res = await toggleLikeFeedItem(item.id);
      store.sync(item.id, res.liked, res.likes);
    } catch {
      store.sync(item.id, prev.liked, prev.likes);
    }
  };

  const handleCollect = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const prev = { collected, collects: localCollects };
    const next = !collected;
    setCollected(next);
    setLocalCollects((c) => Math.max(0, c + (next ? 1 : -1)));
    try {
      const res = await toggleCollectFeedItem(item.id);
      setCollected(res.collected);
      setLocalCollects(res.collects);
    } catch {
      setCollected(prev.collected);
      setLocalCollects(prev.collects);
    }
  };

  return (
    <article
      className="bg-white rounded-2xl overflow-hidden cursor-pointer group shadow-[0_1px_3px_rgba(0,0,0,0.06)] hover:shadow-[0_4px_16px_rgba(0,0,0,0.10)] transition-shadow duration-300"
      onClick={() => { onClick ? onClick(item) : navigate(`/feed/${item.id}`); }}
    >
      {/* ── Image ── */}
      <div className="relative overflow-hidden aspect-[4/4.5]">
        <img
          src={item.image || item.images?.[0]}
          alt={item.title}
          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
          loading="lazy"
        />
        {/* Tag */}
        <div className="absolute top-2.5 left-2.5">
          <TagBadge tag={item.tag} />
        </div>
        {/* Topics */}
        {item.topics && item.topics.length > 0 && (
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex flex-wrap gap-1">
            {item.topics.slice(0, 3).map((t) => (
              <button
                key={t}
                type="button"
                onClick={(e) => {
                  if (onTopicClick) {
                    e.stopPropagation();
                    onTopicClick(t);
                  }
                }}
                className="text-[9px] text-white/90 bg-black/30 hover:bg-black/55 backdrop-blur-sm px-1.5 py-0.5 rounded-full transition-colors"
              >
                #{t}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Content ── */}
      <div className="px-3 pt-2.5 pb-3 space-y-2">
        <div>
          <h3 className="text-xs font-semibold text-neutral-900 leading-snug">{item.title}</h3>
          {item.desc && (
            <p className="text-[11px] text-neutral-400 mt-0.5 leading-relaxed line-clamp-2">{item.desc}</p>
          )}
        </div>

        <AuthorRow author={item.author} publishedAt={item.publishedAt} />

        <div className="border-t border-neutral-50 -mx-3 px-3 pt-2">
          <ActionBar
            item={item}
            liked={liked}
            localLikes={localLikes}
            localCollects={localCollects}
            collected={collected}
            onLike={handleLike}
            onCollect={handleCollect}
          />
        </div>
      </div>
    </article>
  );
}

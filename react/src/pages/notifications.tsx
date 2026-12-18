import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  Heart,
  MessageCircle,
  UserPlus,
  Sparkles,
  CheckCheck,
  Trash2,
  RefreshCw,
  Loader2,
  ChevronRight,
} from "lucide-react";
import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotificationItem,
  type NotificationFilter,
  type NotificationItem,
  type NotificationType,
} from "@/api/notification";
import { useNotificationStore } from "@/store/notification";
import { toast } from "@/components/toast";

const FILTERS: { key: NotificationFilter; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "unread", label: "未读" },
  { key: "like", label: "点赞" },
  { key: "comment", label: "评论" },
  { key: "follow", label: "关注" },
  { key: "new_post", label: "关注动态" },
];

const PAGE_SIZE = 15;

function formatRelativeTime(iso: string | null): string {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 60_000) return "刚刚";
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins} 分钟前`;
  const hours = Math.floor(diff / 3_600_000);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(diff / 86_400_000);
  if (days < 30) return `${days} 天前`;
  return new Date(iso).toLocaleDateString("zh-CN");
}

function TypeBadge({ type }: { type: NotificationType }) {
  switch (type) {
    case "like":
      return (
        <span className="w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center ring-2 ring-white">
          <Heart size={9} className="fill-white" />
        </span>
      );
    case "comment":
      return (
        <span className="w-4 h-4 rounded-full bg-sky-500 text-white flex items-center justify-center ring-2 ring-white">
          <MessageCircle size={9} />
        </span>
      );
    case "follow":
      return (
        <span className="w-4 h-4 rounded-full bg-violet-500 text-white flex items-center justify-center ring-2 ring-white">
          <UserPlus size={9} />
        </span>
      );
    case "new_post":
      return (
        <span className="w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center ring-2 ring-white">
          <Sparkles size={9} />
        </span>
      );
    default:
      return (
        <span className="w-4 h-4 rounded-full bg-neutral-800 text-white flex items-center justify-center ring-2 ring-white">
          <Bell size={9} />
        </span>
      );
  }
}

function FallbackIcon({ type }: { type: NotificationType }) {
  switch (type) {
    case "like":
      return <Heart size={16} className="text-rose-500" />;
    case "comment":
      return <MessageCircle size={16} className="text-sky-500" />;
    case "follow":
      return <UserPlus size={16} className="text-violet-500" />;
    case "new_post":
      return <Sparkles size={16} className="text-amber-500" />;
    default:
      return <Bell size={16} className="text-neutral-500" />;
  }
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { unreadCount, setUnreadCount, decrementUnread, clearUnread } =
    useNotificationStore();

  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const loadFirst = useCallback(
    async (activeFilter: NotificationFilter) => {
      setLoading(true);
      try {
        const res = await getNotifications({
          page: 1,
          pageSize: PAGE_SIZE,
          filter: activeFilter,
        });
        setItems(res.items);
        setPage(1);
        setHasMore(res.hasMore);
        setUnreadCount(res.unreadCount);
      } catch {
        // http client already shows toast
      } finally {
        setLoading(false);
      }
    },
    [setUnreadCount]
  );

  useEffect(() => {
    loadFirst(filter);
  }, [filter, loadFirst]);

  const handleLoadMore = async () => {
    if (loading || loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await getNotifications({
        page: nextPage,
        pageSize: PAGE_SIZE,
        filter,
      });
      setItems((prev) => {
        const seen = new Set(prev.map((i) => i.id));
        return [...prev, ...res.items.filter((i) => !seen.has(i.id))];
      });
      setPage(nextPage);
      setHasMore(res.hasMore);
      setUnreadCount(res.unreadCount);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      clearUnread();
      if (filter === "unread") {
        setItems([]);
        setHasMore(false);
      } else {
        setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      }
      toast("已全部标为已读", "success");
    } finally {
      setMarkingAll(false);
    }
  };

  const handleItemClick = (item: NotificationItem) => {
    if (!item.read) {
      setItems((prev) =>
        filter === "unread"
          ? prev.filter((n) => n.id !== item.id)
          : prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
      );
      decrementUnread(1);
      markNotificationRead(item.id);
    }

    if (item.targetType === "feed" && item.targetId) {
      navigate(`/feed/${item.targetId}`);
    } else if (item.targetType === "user" && item.targetId) {
      navigate(`/user/${item.targetId}`);
    }
  };

  const handleDelete = async (e: React.MouseEvent, item: NotificationItem) => {
    e.stopPropagation();
    const prevItems = items;
    setItems((list) => list.filter((n) => n.id !== item.id));
    if (!item.read) decrementUnread(1);
    try {
      await deleteNotificationItem(item.id);
    } catch {
      setItems(prevItems);
      if (!item.read) setUnreadCount(unreadCount);
    }
  };

  return (
    <div className="min-h-full bg-neutral-50 text-neutral-900 pb-24 lg:pb-10">
      {/* Header */}
      <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-neutral-100/60">
        <div className="px-5 lg:px-8 h-14 flex items-center justify-between gap-3 max-w-3xl mx-auto">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold tracking-tight text-neutral-900">
              消息通知
            </span>
            {unreadCount > 0 && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-500 text-white tabular-nums">
                {unreadCount > 99 ? "99+" : unreadCount} 未读
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0 || markingAll}
              className="inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded-full border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {markingAll ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <CheckCheck size={13} />
              )}
              全部已读
            </button>
            <button
              type="button"
              aria-label="刷新通知"
              onClick={() => loadFirst(filter)}
              disabled={loading}
              className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 transition-colors disabled:opacity-50"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>
      </div>

      <div className="px-5 lg:px-8 py-5 max-w-3xl mx-auto space-y-4">
        {/* Filter pills */}
        <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-0.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`shrink-0 text-xs px-3.5 py-1.5 rounded-full font-medium transition-all ${
                filter === f.key
                  ? "bg-neutral-900 text-white shadow-sm"
                  : "bg-white text-neutral-500 border border-neutral-200/80 hover:border-neutral-400"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* List */}
        {loading ? (
          <div className="space-y-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-neutral-100 p-4 flex items-center gap-3.5 animate-pulse"
              >
                <div className="w-10 h-10 rounded-full bg-neutral-100 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 bg-neutral-100 rounded-full w-3/5" />
                  <div className="h-2.5 bg-neutral-100 rounded-full w-1/4" />
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-neutral-100 py-20 px-6 flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-neutral-100 flex items-center justify-center mb-3">
              <Bell size={20} className="text-neutral-300" />
            </div>
            <p className="text-sm font-medium text-neutral-900">
              {filter === "unread" ? "没有未读通知" : "暂时还没有消息通知"}
            </p>
            <p className="text-xs text-neutral-400 mt-1">
              当有人点赞、评论、关注你或你关注的创作者发布新穿搭时，会在这里提醒你
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {items.map((item) => {
                const clickable =
                  (item.targetType === "feed" || item.targetType === "user") &&
                  Boolean(item.targetId);

                return (
                  <div
                    key={item.id}
                    onClick={() => handleItemClick(item)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleItemClick(item);
                      }
                    }}
                    className={`group relative rounded-2xl border transition-all px-4 py-3.5 flex items-start gap-3.5 cursor-pointer ${
                      item.read
                        ? "bg-white/75 border-neutral-100 hover:bg-white hover:border-neutral-200"
                        : "bg-white border-neutral-200/90 shadow-[0_2px_8px_rgba(0,0,0,0.04)] hover:border-neutral-300"
                    }`}
                  >
                    {/* Avatar + Type badge */}
                    <div className="relative shrink-0 mt-0.5">
                      {item.avatar ? (
                        <img
                          src={item.avatar}
                          alt=""
                          className="w-10 h-10 rounded-full object-cover bg-neutral-100"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center">
                          <FallbackIcon type={item.type} />
                        </div>
                      )}
                      <div className="absolute -bottom-0.5 -right-0.5">
                        <TypeBadge type={item.type} />
                      </div>
                    </div>

                    {/* Text content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`text-[13px] leading-snug ${
                            item.read
                              ? "text-neutral-600 font-normal"
                              : "text-neutral-900 font-medium"
                          }`}
                        >
                          {item.title}
                        </p>
                        {!item.read && (
                          <span
                            aria-label="未读"
                            className="mt-1.5 w-2 h-2 rounded-full bg-red-500 shrink-0"
                          />
                        )}
                      </div>

                      {item.content && (
                        <p className="mt-1.5 text-xs text-neutral-500 bg-neutral-50 border-l-2 border-neutral-200 px-2.5 py-1.5 rounded-r-lg line-clamp-2">
                          {item.content}
                        </p>
                      )}

                      <div className="mt-1.5 flex items-center gap-2 text-[11px] text-neutral-400">
                        <span>{formatRelativeTime(item.createdAt)}</span>
                        {clickable && (
                          <span className="inline-flex items-center gap-0.5 text-neutral-400 group-hover:text-neutral-700 transition-colors">
                            · 查看详情 <ChevronRight size={11} />
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Delete button */}
                    <button
                      type="button"
                      aria-label="删除通知"
                      onClick={(e) => handleDelete(e, item)}
                      className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-neutral-300 hover:text-red-500 hover:bg-red-50 transition-all lg:opacity-0 lg:group-hover:opacity-100"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
            </div>

            {hasMore && (
              <div className="flex justify-center pt-4">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="inline-flex items-center gap-1.5 text-xs text-neutral-600 hover:text-neutral-900 border border-neutral-200 bg-white rounded-full px-5 py-2 hover:border-neutral-400 transition-colors disabled:opacity-50"
                >
                  {loadingMore && <Loader2 size={12} className="animate-spin" />}
                  {loadingMore ? "加载中…" : "加载更多"}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

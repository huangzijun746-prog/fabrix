/**
 * MyPostsPage — 我的帖子管理页面
 *
 * 功能：
 * - 帖子列表（显示数据：点赞、评论、收藏、浏览）
 * - 数据概览
 * - 隐藏/取消隐藏
 * - 删除帖子
 */
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Trash2, Heart, MessageCircle, Bookmark, BarChart3, Loader2 } from "lucide-react";
import { getMyPosts, deleteFeedItem, toggleHideFeedItem, MyPostItem } from "@/api/feed";
import { formatCount } from "@/lib/format";

function PostCard({
  post,
  onHide,
  onDelete,
}: {
  post: MyPostItem;
  onHide: () => void;
  onDelete: () => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const [hiding, setHiding] = useState(false);

  const handleDelete = async () => {
    if (!confirm("确定要删除这条帖子吗？删除后无法恢复。")) return;
    setDeleting(true);
    try {
      await onDelete();
    } finally {
      setDeleting(false);
    }
  };

  const handleHide = async () => {
    setHiding(true);
    try {
      await onHide();
    } finally {
      setHiding(false);
    }
  };

  return (
    <div className={`bg-white rounded-2xl border overflow-hidden ${post.hidden ? "border-amber-200 bg-amber-50/30" : "border-neutral-100"}`}>
      {/* 帖子内容 */}
      <div className="flex gap-3 p-4">
        {/* 图片 */}
        <div className="w-20 h-20 rounded-lg overflow-hidden bg-neutral-100 shrink-0">
          <img src={post.image || post.images[0]} alt={post.title} className="w-full h-full object-cover" />
        </div>

        {/* 信息 */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-medium text-neutral-900 line-clamp-2">{post.title}</h3>
            {post.hidden && (
              <span className="shrink-0 text-[10px] px-1.5 py-0.5 bg-amber-100 text-amber-600 rounded">已隐藏</span>
            )}
          </div>

          {/* 数据统计 */}
          <div className="flex items-center gap-4 mt-2">
            <span className="flex items-center gap-1 text-xs text-neutral-400">
              <Heart size={12} /> {formatCount(post.likes)}
            </span>
            <span className="flex items-center gap-1 text-xs text-neutral-400">
              <MessageCircle size={12} /> {formatCount(post.comments)}
            </span>
            <span className="flex items-center gap-1 text-xs text-neutral-400">
              <Bookmark size={12} /> {formatCount(post.collects)}
            </span>
            <span className="flex items-center gap-1 text-xs text-neutral-400">
              <BarChart3 size={12} /> {formatCount(post.views)}
            </span>
          </div>
        </div>
      </div>

      {/* 操作按钮 */}
      <div className="flex items-center justify-end gap-2 px-4 pb-4">
        <button
          onClick={handleHide}
          disabled={hiding}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-500 bg-neutral-100 rounded-lg hover:bg-neutral-200 transition-colors disabled:opacity-50"
        >
          {hiding ? <Loader2 size={12} className="animate-spin" /> : post.hidden ? <Eye size={12} /> : <EyeOff size={12} />}
          {post.hidden ? "取消隐藏" : "隐藏"}
        </button>
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-500 bg-red-50 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50"
        >
          {deleting ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
          删除
        </button>
      </div>
    </div>
  );
}

export default function MyPostsPage() {
  const navigate = useNavigate();
  const [posts, setPosts] = useState<MyPostItem[]>([]);
  const [stats, setStats] = useState({ totalLikes: 0, totalViews: 0 });
  const [loading, setLoading] = useState(true);

  const fetchPosts = async () => {
    try {
      const data = await getMyPosts();
      setPosts(data.items);
      setStats({ totalLikes: data.totalLikes, totalViews: data.totalViews });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  const handleHide = async (postId: string) => {
    const res = await toggleHideFeedItem(postId);
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, hidden: res.hidden } : p))
    );
  };

  const handleDelete = async (postId: string) => {
    await deleteFeedItem(postId);
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  return (
    <div className="min-h-full bg-neutral-50 text-neutral-900 pb-20 lg:pb-0">
      {/* Header */}
      <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-neutral-100/60">
        <div className="px-6 lg:px-8 h-14 flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="shrink-0 w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 transition-colors"
          >
            <ArrowLeft size={15} />
          </button>
          <span className="text-sm font-medium text-neutral-900">我的帖子</span>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-neutral-300" />
        </div>
      ) : (
        <>
          {/* 数据概览 */}
          <div className="px-6 lg:px-8 pt-6">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white rounded-2xl border border-neutral-100 p-4">
                <p className="text-xs text-neutral-400">累计获赞</p>
                <p className="text-2xl font-semibold text-neutral-900 mt-1">{formatCount(stats.totalLikes)}</p>
              </div>
              <div className="bg-white rounded-2xl border border-neutral-100 p-4">
                <p className="text-xs text-neutral-400">累计浏览</p>
                <p className="text-2xl font-semibold text-neutral-900 mt-1">{formatCount(stats.totalViews)}</p>
              </div>
            </div>
          </div>

          {/* 帖子列表 */}
          <div className="px-6 lg:px-8 pt-6 pb-8">
            <p className="text-xs font-medium text-neutral-400 mb-3">共 {posts.length} 篇帖子</p>

            {posts.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-sm text-neutral-300">还没有发布过帖子</p>
              </div>
            ) : (
              <div className="space-y-3">
                {posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onHide={() => handleHide(post.id)}
                    onDelete={() => handleDelete(post.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

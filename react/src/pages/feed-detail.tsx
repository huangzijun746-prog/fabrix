import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState, useCallback } from "react";
import { ArrowLeft, Heart, MessageCircle, Bookmark, Share2, Sparkles, Eye, Check, Flag } from "lucide-react";
import { useFeedDetail } from "@/hooks/use-feed-detail";
import { recordFeedView } from "@/api/feed";
import { timeAgo, formatCount } from "@/lib/format";
import ImageCarousel from "@/components/feed/image-carousel";
import CommentSection from "@/components/feed/comment-section";
import RelatedFeed from "@/components/feed/related-feed";
import ReportDialog from "@/components/report-dialog";
import { useAuthStore } from "@/store/auth";

/* ── Skeleton ── */
function SkeletonDetail() {
  return (
    <div className="min-h-full bg-neutral-50 text-neutral-900 pb-24 lg:pb-8">
      <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-neutral-100/60">
        <div className="px-4 lg:px-8 h-12 flex items-center">
          <div className="w-8 h-8 rounded-full bg-neutral-100 animate-pulse" />
        </div>
      </div>
      <div className="max-w-5xl mx-auto px-4 lg:px-8 pt-4">
        <div className="lg:grid lg:grid-cols-[1fr_380px] lg:gap-8">
          <div className="aspect-[3/4] lg:aspect-[4/5] bg-neutral-100 rounded-2xl animate-pulse" />
          <div className="mt-4 lg:mt-0 space-y-3">
            <div className="h-5 bg-neutral-100 rounded-full w-3/4 animate-pulse" />
            <div className="h-3 bg-neutral-100 rounded-full w-full animate-pulse" />
            <div className="h-3 bg-neutral-100 rounded-full w-2/3 animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Share helper ── */
async function handleShare(title: string, url: string, setShowCopied: (v: boolean) => void) {
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
    } catch {
      /* user cancelled */
    }
  } else {
    try {
      await navigator.clipboard.writeText(url);
      setShowCopied(true);
      setTimeout(() => setShowCopied(false), 2000);
    } catch {
      /* clipboard failed */
    }
  }
}

export default function FeedDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { detail, liked, likes, collected, collects, followed, comments, commentTotal, related, loading, error, toggleLike, toggleCollect, toggleFollow, handleCommentAdded } = useFeedDetail(id);

  const [showCopied, setShowCopied] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const userId = useAuthStore((s) => s.user?.id);

  useEffect(() => {
    if (id) {
      recordFeedView(id).catch(() => { });
    }
  }, [id]);

  /* 移动端点击评论图标 → 滚到评论区 */
  const scrollToComment = useCallback(() => {
    const el = document.getElementById("mobile-comment-section");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  if (loading) return <SkeletonDetail />;
  if (error || !detail) {
    navigate("/feed", { replace: true });
    return null;
  }

  const allImages = detail.images && detail.images.length > 0 ? detail.images : [detail.image];
  const shareUrl = `${window.location.origin}/feed/${id}`;

  return (
    <div className="min-h-full bg-neutral-50 text-neutral-900 flex flex-col">

      {/* ── Sticky Header ── */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-neutral-100/60">
        <div className="max-w-5xl mx-auto px-4 lg:px-8 h-12 flex items-center gap-2.5">
          <button
            onClick={() => navigate(-1)}
            className="shrink-0 w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 transition-colors"
          >
            <ArrowLeft size={15} />
          </button>

          <button
            onClick={() => navigate(`/user/${detail.author.id}`)}
            className="flex-1 flex items-center gap-2 min-w-0"
          >
            <div className="w-7 h-7 rounded-full bg-neutral-100 flex items-center justify-center shrink-0 overflow-hidden">
              {detail.author.avatar ? (
                <img src={detail.author.avatar} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="text-[10px] font-semibold text-neutral-400">{detail.author.name[0]}</span>
              )}
            </div>
            <span className="text-sm font-medium text-neutral-900 truncate">{detail.author.name}</span>
          </button>

          <button
            onClick={toggleFollow}
            className={`shrink-0 text-xs font-medium px-4 py-1.5 rounded-full transition-colors ${followed
              ? "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"
              : "bg-neutral-900 text-white hover:bg-neutral-700"
              }`}
          >
            {followed ? "已关注" : "关注"}
          </button>

        </div>
      </header>

      {/* ── Main Content ── */}
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 lg:px-8 pt-4 pb-20 lg:pb-8">
        <div className="lg:grid lg:grid-cols-[1fr_380px] lg:gap-8">

          {/* Left: Image */}
          <div className="lg:sticky lg:top-16 lg:self-start">
            <ImageCarousel images={allImages} />
          </div>

          {/* Right: Info + Comments */}
          <div className="mt-4 lg:mt-0 space-y-4">

            {/* Meta: tag + time + views */}
            <div className="flex items-center gap-2 flex-wrap">
              {detail.tag !== "社区穿搭" ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-neutral-900 text-white">
                  <Sparkles size={8} />
                  {detail.tag}
                </span>
              ) : (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-500">
                  {detail.tag}
                </span>
              )}
              <span className="text-[10px] text-neutral-300">{timeAgo(detail.publishedAt)}</span>
              <span className="flex items-center gap-0.5 text-[10px] text-neutral-300 ml-auto">
                <Eye size={10} />
                {formatCount(detail.views)}
              </span>
            </div>

            {/* Title */}
            <h1 className="text-lg font-semibold text-neutral-900 tracking-tight leading-snug">{detail.title}</h1>

            {/* Description */}
            {detail.desc && (
              <p className="text-sm text-neutral-500 leading-relaxed whitespace-pre-line">{detail.desc}</p>
            )}

            {/* Topics */}
            {detail.topics && detail.topics.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {detail.topics.map((t) => (
                  <span key={t} className="text-[11px] text-blue-500 bg-blue-50 px-2.5 py-1 rounded-full cursor-pointer hover:bg-blue-100 transition-colors">#{t}</span>
                ))}
              </div>
            )}

            {/* Author card (右侧信息区里) */}
            <button
              onClick={() => navigate(`/user/${detail.author.id}`)}
              className="w-full flex items-center gap-3 p-3 bg-white rounded-xl border border-neutral-100 hover:border-neutral-200 transition-colors text-left"
            >
              <div className="w-10 h-10 rounded-full bg-neutral-100 shrink-0 overflow-hidden">
                {detail.author.avatar ? (
                  <img src={detail.author.avatar} alt="" className="w-full h-full object-cover" />
                ) : (
                  <span className="w-full h-full flex items-center justify-center text-sm font-semibold text-neutral-400">{detail.author.name[0]}</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-neutral-900 truncate">{detail.author.name}</p>
                {detail.author.followers !== undefined && (
                  <p className="text-[11px] text-neutral-400 mt-0.5">{formatCount(detail.author.followers)} 粉丝</p>
                )}
              </div>
            </button>

            {/* Desktop action row */}
            <div className="hidden lg:flex items-center gap-1 pt-2 border-t border-neutral-100">
              <button onClick={toggleLike} className="flex items-center gap-1.5 px-3 py-2 rounded-full hover:bg-neutral-100 transition-colors">
                <Heart size={16} className={liked ? "fill-red-500 stroke-red-500" : "stroke-neutral-400"} />
                <span className={`text-xs tabular-nums ${liked ? "text-red-500" : "text-neutral-400"}`}>{formatCount(likes)}</span>
              </button>
              <button className="flex items-center gap-1.5 px-3 py-2 rounded-full hover:bg-neutral-100 transition-colors">
                <MessageCircle size={16} className="stroke-neutral-400" />
                <span className="text-xs text-neutral-400 tabular-nums">{formatCount(commentTotal)}</span>
              </button>
              <button
                onClick={toggleCollect}
                className="flex items-center gap-1.5 px-3 py-2 rounded-full hover:bg-neutral-100 transition-colors"
              >
                <Bookmark size={16} className={collected ? "fill-neutral-900 stroke-neutral-900" : "stroke-neutral-400"} />
                <span className={`text-xs tabular-nums ${collected ? "text-neutral-900" : "text-neutral-400"}`}>{formatCount(collects)}</span>
              </button>
              <button
                onClick={() => handleShare(detail.title, shareUrl, setShowCopied)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-full hover:bg-neutral-100 transition-colors ml-auto relative"
              >
                {showCopied ? <Check size={16} className="stroke-green-500" /> : <Share2 size={16} className="stroke-neutral-400" />}
                <span className={`text-xs ${showCopied ? "text-green-500" : "text-neutral-400"}`}>{showCopied ? "已复制" : "分享"}</span>
              </button>
              {detail.author.id !== userId && (
                <button
                  onClick={() => setReportOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-full hover:bg-red-50 transition-colors"
                >
                  <Flag size={15} className="stroke-neutral-400" />
                  <span className="text-xs text-neutral-400">举报</span>
                </button>
              )}
            </div>

            {/* Comment section (desktop) */}
            <div className="hidden lg:block">
              <CommentSection
                feedItemId={id!}
                comments={comments}
                total={commentTotal}
                onCommentAdded={handleCommentAdded}
              />
            </div>
          </div>
        </div>

        {/* Mobile comment section (展开式) */}
        <div id="mobile-comment-section" className="lg:hidden mt-6">
          <CommentSection
            feedItemId={id!}
            comments={comments}
            total={commentTotal}
            onCommentAdded={handleCommentAdded}
          />
        </div>

        {/* Related Feed — 桌面+移动端都显示 */}
        <RelatedFeed items={related} />
      </main>

      {/* ── Mobile bottom action bar ── */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xl border-t border-neutral-100/80 safe-area-bottom">
        <div className="flex items-center gap-1 px-4 py-2">
          {/* 快捷评论输入 */}
          <button
            onClick={scrollToComment}
            className="flex-1 text-left text-xs text-neutral-300 bg-neutral-50 rounded-full px-3.5 py-2.5 border border-neutral-100"
          >
            说点什么...
          </button>

          <button
            onClick={toggleLike}
            className="shrink-0 flex flex-col items-center justify-center w-12 py-1"
          >
            <Heart size={18} className={`transition-all ${liked ? "fill-red-500 stroke-red-500 scale-110" : "stroke-neutral-400"}`} />
            <span className={`text-[10px] mt-0.5 tabular-nums ${liked ? "text-red-500" : "text-neutral-400"}`}>{formatCount(likes)}</span>
          </button>

          <button
            onClick={scrollToComment}
            className="shrink-0 flex flex-col items-center justify-center w-12 py-1"
          >
            <MessageCircle size={18} className="stroke-neutral-400" />
            <span className="text-[10px] mt-0.5 text-neutral-400 tabular-nums">{formatCount(commentTotal)}</span>
          </button>

          <button
            onClick={toggleCollect}
            className="shrink-0 flex flex-col items-center justify-center w-12 py-1"
          >
            <Bookmark size={18} className={`transition-all ${collected ? "fill-neutral-900 stroke-neutral-900 scale-110" : "stroke-neutral-400"}`} />
            <span className={`text-[10px] mt-0.5 tabular-nums ${collected ? "text-neutral-900" : "text-neutral-400"}`}>{formatCount(collects)}</span>
          </button>

          <button
            onClick={() => handleShare(detail.title, shareUrl, setShowCopied)}
            className="shrink-0 flex flex-col items-center justify-center w-12 py-1"
          >
            {showCopied ? <Check size={18} className="stroke-green-500" /> : <Share2 size={18} className="stroke-neutral-400" />}
            <span className={`text-[10px] mt-0.5 ${showCopied ? "text-green-500" : "text-neutral-400"}`}>{showCopied ? "已复制" : "分享"}</span>
          </button>

          {detail.author.id !== userId && (
            <button
              onClick={() => setReportOpen(true)}
              className="shrink-0 flex flex-col items-center justify-center w-12 py-1"
            >
              <Flag size={18} className="stroke-neutral-400" />
              <span className="text-[10px] mt-0.5 text-neutral-400">举报</span>
            </button>
          )}
        </div>
      </div>

      <ReportDialog
        open={reportOpen}
        targetId={detail.id}
        targetName={detail.title}
        targetType="feed"
        onClose={() => setReportOpen(false)}
      />
    </div>
  );
}

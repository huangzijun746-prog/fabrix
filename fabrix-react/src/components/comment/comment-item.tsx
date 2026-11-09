import { useState, useEffect, useCallback } from "react";
import { Heart, ChevronRight } from "lucide-react";
import { useCommentApi } from "./context";
import { timeAgo, formatCount } from "@/lib/format";
import type { Comment } from "@/api/types";

const MAX_NEST_DEPTH = 4;

interface Props {
  comment: Comment;
  depth?: number;
  onReply: (comment: Comment) => void;
  registerPusher?: (id: string, fn: (reply: Comment) => void) => void;
  unregisterPusher?: (id: string) => void;
}

export default function CommentItem({ comment, depth = 0, onReply, registerPusher, unregisterPusher }: Props) {
  const api = useCommentApi();
  const [liked, setLiked] = useState(comment.liked);
  const [localLikes, setLocalLikes] = useState(comment.likes);
  const [localReplyCount, setLocalReplyCount] = useState(comment.replyCount);
  const [replies, setReplies] = useState<Comment[]>([]);
  const [showReplies, setShowReplies] = useState(false);
  const [loadingReplies, setLoadingReplies] = useState(false);

  const pushReply = useCallback((reply: Comment) => {
    setReplies((prev) => [...prev, reply]);
    setLocalReplyCount((n) => n + 1);
    setShowReplies(true);
  }, []);

  useEffect(() => {
    if (depth === 0 && registerPusher) {
      registerPusher(comment.id, pushReply);
      return () => unregisterPusher?.(comment.id);
    }
  }, [comment.id, depth, registerPusher, unregisterPusher, pushReply]);

  const handleToggleLike = async () => {
    const next = !liked;
    setLiked(next);
    setLocalLikes((n) => n + (next ? 1 : -1));
    try {
      const res = await api.toggleLike(comment.id);
      setLiked(res.liked);
      setLocalLikes(res.likes);
    } catch {
      setLiked(!next);
      setLocalLikes((n) => n + (next ? -1 : 1));
    }
  };

  const handleToggleReplies = async () => {
    if (showReplies) { setShowReplies(false); return; }
    if (replies.length === 0) {
      setLoadingReplies(true);
      try {
        const data = await api.getReplies(comment.id);
        setReplies(data);
      } finally { setLoadingReplies(false); }
    }
    setShowReplies(true);
  };

  const avatarSize = depth === 0 ? 32 : 24;

  return (
    <div className={depth === 0 ? "py-3" : "pt-2.5"}>
      <div className="flex gap-2.5">
        <div
          className="rounded-full bg-neutral-100 flex items-center justify-center shrink-0 overflow-hidden"
          style={{ width: avatarSize, height: avatarSize, minWidth: avatarSize }}
        >
          {comment.user.avatar ? (
            <img src={comment.user.avatar} alt="" className="w-full h-full object-cover" />
          ) : (
            <span className="text-[10px] font-semibold text-neutral-400">{comment.user.name[0]}</span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-neutral-700">{comment.user.name}</span>
            <span className="text-[10px] text-neutral-300">{timeAgo(comment.createdAt)}</span>
          </div>
          <p className="text-sm text-neutral-400 mt-0.5 leading-relaxed">
            {comment.replyToName && (
              <span className="text-xs text-blue-300">@{comment.replyToName} </span>
            )}
            {comment.content}
          </p>

          {comment.content !== '此评论已被系统屏蔽' && (
            <div className="flex items-center gap-3.5 mt-1.5">
              <button
                onClick={handleToggleLike}
                className={`flex items-center gap-1 text-[11px] transition-colors ${liked ? "text-red-500" : "text-neutral-400 hover:text-red-400"}`}
              >
                <Heart size={12} className={liked ? "fill-red-500" : ""} />
                {localLikes > 0 && formatCount(localLikes)}
              </button>
              <button
                onClick={() => onReply(comment)}
                className="text-[11px] text-neutral-400 hover:text-neutral-600 transition-colors"
              >
                回复
              </button>
            </div>
          )}

          {localReplyCount > 0 && (
            <button
              onClick={handleToggleReplies}
              className="flex items-center gap-1.5 mt-2 text-[11px] font-medium text-neutral-500 hover:text-neutral-700 transition-colors"
            >
              <ChevronRight size={12} className={`transition-transform ${showReplies ? "rotate-90" : ""}`} />
              {showReplies ? "收起回复" : `查看 ${localReplyCount} 条回复`}
            </button>
          )}

          {loadingReplies && (
            <div className="mt-2 flex items-center gap-2 text-[11px] text-neutral-300">
              <div className="w-3 h-3 rounded-full border border-neutral-200 border-t-neutral-400 animate-spin" />
              加载中...
            </div>
          )}

          {showReplies && replies.length > 0 && (
            <div className={depth < MAX_NEST_DEPTH - 1 ? "mt-1 pl-0.5 border-l-2 border-neutral-100 ml-0.5" : "mt-1"}>
              {replies.map((r) => (
                <div key={r.id} className={depth < MAX_NEST_DEPTH - 1 ? "pl-3" : ""}>
                  <CommentItem comment={r} depth={depth + 1} onReply={onReply} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

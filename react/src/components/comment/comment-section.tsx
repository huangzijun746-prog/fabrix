import { useState, useRef, useCallback } from "react";
import { MessageCircle, Send } from "lucide-react";
import { useCommentApi } from "./context";
import { formatCount } from "@/lib/format";
import CommentItem from "./comment-item";
import type { Comment } from "@/api/types";

interface ReplyTarget {
  comment: Comment;
  rootId: string;
}

interface Props {
  targetId: string;
  comments: Comment[];
  total: number;
  onCommentAdded: (comment: Comment, rootId?: string) => void;
}

export default function CommentSection({ targetId, comments, total, onCommentAdded }: Props) {
  const api = useCommentApi();
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pushersRef = useRef<Map<string, (reply: Comment) => void>>(new Map());

  const registerPusher = useCallback((id: string, fn: (reply: Comment) => void) => {
    pushersRef.current.set(id, fn);
  }, []);

  const unregisterPusher = useCallback((id: string) => {
    pushersRef.current.delete(id);
  }, []);

  const handleReply = (comment: Comment) => {
    const rootId = comment.parentId ?? comment.id;
    setReplyTarget({ comment, rootId });
    inputRef.current?.focus();
  };

  const handleSubmit = async () => {
    if (!text.trim() || submitting) return;
    setSubmitting(true);
    try {
      const parentId = replyTarget?.rootId;
      const replyToId = replyTarget?.comment.id;
      const c = await api.post(targetId, text.trim(), parentId, replyToId);
      onCommentAdded(c, parentId);
      if (parentId) {
        pushersRef.current.get(parentId)?.(c);
      }
      setText("");
      setReplyTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-4 bg-white rounded-2xl border border-neutral-100 overflow-hidden" style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
      <div className="px-4 py-3 border-b border-neutral-50">
        <p className="text-xs font-medium text-neutral-500 tracking-wide">
          评论 {total > 0 && <span className="text-neutral-300">({formatCount(total)})</span>}
        </p>
      </div>

      <div className="px-4 py-3 border-b border-neutral-50">
        {replyTarget && (
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[11px] text-neutral-400">
              回复 <span className="font-medium text-blue-500">@{replyTarget.comment.user.name}</span>
            </span>
            <button
              onClick={() => setReplyTarget(null)}
              className="text-[10px] text-neutral-400 hover:text-neutral-500 transition-colors"
            >
              取消
            </button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            placeholder={replyTarget ? `回复 @${replyTarget.comment.user.name}...` : "说点什么..."}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            className="flex-1 text-sm bg-neutral-50 rounded-full px-3.5 py-2 outline-none focus:bg-white focus:ring-2 focus:ring-neutral-200 transition-all placeholder:text-neutral-300 text-neutral-900"
          />
          <button
            onClick={handleSubmit}
            disabled={!text.trim() || submitting}
            className="shrink-0 w-8 h-8 rounded-full bg-neutral-900 text-white flex items-center justify-center disabled:bg-neutral-200 disabled:text-neutral-400 transition-colors"
          >
            <Send size={13} />
          </button>
        </div>
      </div>

      <div className="px-4">
        {comments.length === 0 ? (
          <div className="py-10 text-center">
            <MessageCircle size={24} className="mx-auto text-neutral-200 mb-2" />
            <p className="text-xs text-neutral-300">还没有评论，来发表第一条吧</p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-50">
            {comments.map((c) => (
              <CommentItem key={c.id} comment={c} onReply={handleReply} registerPusher={registerPusher} unregisterPusher={unregisterPusher} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

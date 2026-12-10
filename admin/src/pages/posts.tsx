import { useEffect, useState } from "react";
import { Eye, EyeOff, Trash2, Undo2, MessageSquare } from "lucide-react";

import {
  AdminComment,
  AdminPost,
  listAdminPosts,
  listPostComments,
  updateAdminPost,
} from "@/api/admin";
import { toast } from "@/components/toast";
import {
  Card,
  ConfirmDialog,
  EmptyState,
  errorToast,
  Loading,
  PageHeader,
  Pagination,
  SearchInput,
} from "@/components/admin/ui";

export default function AdminPostsPage() {
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{
    items: AdminPost[];
    total: number;
    hasMore: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<{
    post: AdminPost;
    patch: { hidden?: boolean; deleted?: boolean };
  } | null>(null);
  const [commentPost, setCommentPost] = useState<AdminPost | null>(null);
  const [comments, setComments] = useState<AdminComment[]>([]);

  useEffect(() => {
    const t = setTimeout(() => setPage(1), 400);

    return () => clearTimeout(t);
  }, [keyword]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await listAdminPosts({
        keyword: keyword || undefined,
        page,
        pageSize: 20,
      });

      setData({ items: res.items, total: res.total, hasMore: res.hasMore });
    } catch {
      toast("加载内容失败", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [keyword, page]);

  const apply = async () => {
    if (!pending) return;
    try {
      const updated = await updateAdminPost(pending.post.id, pending.patch);

      setData(
        (d) =>
          d && {
            ...d,
            items: d.items.map((p) => (p.id === updated.id ? updated : p)),
          },
      );
      toast("内容状态已更新", "success");
      setPending(null);
    } catch (e) {
      errorToast(e);
    }
  };

  const openComments = async (post: AdminPost) => {
    setCommentPost(post);
    setComments([]);
    try {
      const res = await listPostComments(post.id, { pageSize: 50 });

      setComments(res.items);
    } catch {
      toast("加载评论失败", "error");
    }
  };

  return (
    <div>
      <PageHeader
        desc="帖子列表（含已隐藏/已删除）。下架后 C 端详情立即 404"
        title="内容审核"
      />

      <div className="flex items-center gap-3 mb-4">
        <SearchInput
          placeholder="搜索帖子标题"
          value={keyword}
          onChange={setKeyword}
        />
      </div>

      <Card>
        {loading ? (
          <Loading />
        ) : !data || data.items.length === 0 ? (
          <EmptyState text="没有匹配的帖子" />
        ) : (
          <>
            <div className="divide-y divide-neutral-50">
              {data.items.map((p) => (
                <div key={p.id} className="flex gap-3 p-4">
                  <div className="w-16 h-16 rounded-lg bg-neutral-100 overflow-hidden shrink-0">
                    {(p.image || p.images[0]) && (
                      <img
                        alt=""
                        className="w-full h-full object-cover"
                        src={p.image || p.images[0]}
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-2">
                      <h3 className="text-sm font-medium text-neutral-900 line-clamp-1 flex-1">
                        {p.title}
                      </h3>
                      {p.isDeleted && (
                        <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-red-50 text-red-500">
                          已删除
                        </span>
                      )}
                      {p.hidden && !p.isDeleted && (
                        <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-600">
                          已隐藏
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-neutral-400 line-clamp-1">
                      {p.author.name} · {p.tag}
                    </p>
                    <div className="mt-1.5 flex items-center gap-3 text-[11px] text-neutral-400 tabular-nums">
                      <span>赞 {p.likes}</span>
                      <span>评 {p.comments}</span>
                      <span>藏 {p.collects}</span>
                      <span>看 {p.views}</span>
                      <span>
                        {p.publishedAt ? p.publishedAt.slice(0, 10) : "—"}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    {p.hidden ? (
                      <button
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-emerald-600 bg-emerald-50 hover:bg-emerald-100"
                        onClick={() =>
                          setPending({ post: p, patch: { hidden: false } })
                        }
                      >
                        <Eye size={11} /> 恢复展示
                      </button>
                    ) : (
                      <button
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-amber-600 bg-amber-50 hover:bg-amber-100"
                        onClick={() =>
                          setPending({ post: p, patch: { hidden: true } })
                        }
                      >
                        <EyeOff size={11} /> 下架
                      </button>
                    )}
                    {p.isDeleted ? (
                      <button
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-neutral-500 bg-neutral-100 hover:bg-neutral-200"
                        onClick={() =>
                          setPending({ post: p, patch: { deleted: false } })
                        }
                      >
                        <Undo2 size={11} /> 恢复
                      </button>
                    ) : (
                      <button
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-red-500 bg-red-50 hover:bg-red-100"
                        onClick={() =>
                          setPending({ post: p, patch: { deleted: true } })
                        }
                      >
                        <Trash2 size={11} /> 删除
                      </button>
                    )}
                    <button
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-neutral-400 hover:text-neutral-600"
                      onClick={() => openComments(p)}
                    >
                      <MessageSquare size={11} /> 评论
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {data && (
              <div className="px-4 pb-4">
                <Pagination
                  hasMore={data.hasMore}
                  page={page}
                  total={data.total}
                  onChange={setPage}
                />
              </div>
            )}
          </>
        )}
      </Card>

      <ConfirmDialog
        confirmText="确定"
        danger={
          pending?.patch.deleted === true || pending?.patch.hidden === true
        }
        desc="所有内容变更均为软删，可在列表里随时恢复。"
        open={pending !== null}
        title={
          pending?.patch.deleted === true
            ? "删除该帖子？"
            : pending?.patch.hidden === true
              ? "下架该帖子？"
              : "恢复该帖子？"
        }
        onCancel={() => setPending(null)}
        onConfirm={apply}
      />

      {/* 帖子评论抽屉 */}
      {commentPost && (
        <div className="fixed inset-0 z-[90]">
          <div
            className="absolute inset-0 bg-black/30"
            role="presentation"
            onClick={() => setCommentPost(null)}
          />
          <div className="absolute right-0 top-0 bottom-0 w-full max-w-md bg-white p-5 overflow-y-auto">
            <h3 className="text-sm font-semibold text-neutral-900 mb-1">
              帖子评论
            </h3>
            <p className="text-xs text-neutral-400 mb-4 line-clamp-1">
              {commentPost.title}
            </p>
            {comments.length === 0 ? (
              <EmptyState text="暂无评论" />
            ) : (
              <div className="space-y-3">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded-xl border p-3 ${c.isDeleted ? "border-red-100 bg-red-50/30" : "border-neutral-100"}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-neutral-700">
                        {c.userName ?? "匿名"}
                      </span>
                      {c.isDeleted && (
                        <span className="text-[10px] text-red-500">已删除</span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-neutral-600 break-words">
                      {c.content}
                    </p>
                    <p className="mt-1.5 text-[10px] text-neutral-300">
                      {c.createdAt?.slice(0, 16).replace("T", " ")}
                    </p>
                  </div>
                ))}
              </div>
            )}
            <button
              className="mt-6 w-full py-2 rounded-xl bg-neutral-100 text-xs text-neutral-600 hover:bg-neutral-200"
              onClick={() => setCommentPost(null)}
            >
              关闭
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

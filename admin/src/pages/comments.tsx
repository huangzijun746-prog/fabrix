import { useEffect, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";

import {
  AdminComment,
  listAdminComments,
  updateAdminComment,
} from "@/api/admin";
import { toast } from "@/components/toast";
import {
  Card,
  EmptyState,
  errorToast,
  Loading,
  PageHeader,
  Pagination,
  SearchInput,
} from "@/components/admin/ui";

export default function AdminCommentsPage() {
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{
    items: AdminComment[];
    total: number;
    hasMore: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setPage(1), 400);

    return () => clearTimeout(t);
  }, [keyword]);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    listAdminComments({ keyword: keyword || undefined, page, pageSize: 20 })
      .then((res) => {
        if (!cancelled)
          setData({ items: res.items, total: res.total, hasMore: res.hasMore });
      })
      .catch(() => {
        if (!cancelled) toast("加载评论失败", "error");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [keyword, page]);

  const toggle = async (c: AdminComment) => {
    setBusyId(c.id);
    try {
      const updated = await updateAdminComment(c.id, !c.isDeleted);

      setData(
        (d) =>
          d && {
            ...d,
            items: d.items.map((x) => (x.id === updated.id ? updated : x)),
          },
      );
      toast(updated.isDeleted ? "评论已删除" : "评论已恢复", "success");
    } catch (e) {
      errorToast(e);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        desc="按内容搜索，删除后 C 端评论数同步回退"
        title="评论管理"
      />

      <div className="flex items-center gap-3 mb-4">
        <SearchInput
          placeholder="搜索评论内容"
          value={keyword}
          onChange={setKeyword}
        />
      </div>

      <Card>
        {loading ? (
          <Loading />
        ) : !data || data.items.length === 0 ? (
          <EmptyState text="没有匹配的评论" />
        ) : (
          <>
            <div className="divide-y divide-neutral-50">
              {data.items.map((c) => (
                <div key={c.id} className="flex items-start gap-3 p-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-neutral-700">
                        {c.userName ?? "匿名"}
                      </span>
                      {c.isDeleted && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-50 text-red-500">
                          已删除
                        </span>
                      )}
                      {c.parentId && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-400">
                          回复
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-1 text-sm break-words ${c.isDeleted ? "text-neutral-300 line-through" : "text-neutral-800"}`}
                    >
                      {c.content}
                    </p>
                    <p className="mt-1.5 text-[10px] text-neutral-300 tabular-nums">
                      {c.createdAt
                        ? c.createdAt.slice(0, 16).replace("T", " ")
                        : "—"}{" "}
                      · 赞 {c.likes}
                    </p>
                  </div>
                  <button
                    className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] ${
                      c.isDeleted
                        ? "text-emerald-600 bg-emerald-50 hover:bg-emerald-100"
                        : "text-red-500 bg-red-50 hover:bg-red-100"
                    } disabled:opacity-50`}
                    disabled={busyId === c.id}
                    onClick={() => toggle(c)}
                  >
                    {c.isDeleted ? (
                      <RotateCcw size={11} />
                    ) : (
                      <Trash2 size={11} />
                    )}
                    {c.isDeleted ? "恢复" : "删除"}
                  </button>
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
    </div>
  );
}

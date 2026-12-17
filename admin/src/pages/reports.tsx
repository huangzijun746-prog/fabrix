import { useEffect, useState } from "react";
import { Check, X, EyeOff, Trash2 } from "lucide-react";

import { AdminReport, handleAdminReport, listAdminReports } from "@/api/admin";
import { toast } from "@/components/toast";
import {
  Card,
  ConfirmDialog,
  EmptyState,
  errorToast,
  Loading,
  PageHeader,
  Pagination,
} from "@/components/admin/ui";

const STATUS_TABS = [
  { key: "pending", label: "待处理" },
  { key: "approved", label: "已通过" },
  { key: "rejected", label: "已驳回" },
] as const;

const TARGET_LABEL: Record<string, string> = {
  feed: "帖子",
  comment: "评论",
  user: "用户",
};

type Action = "none" | "hide" | "delete";

export default function AdminReportsPage() {
  const [status, setStatus] = useState<string>("pending");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{
    items: AdminReport[];
    total: number;
    hasMore: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  /** 待确认的处置（通过 + 下架/删除），用站点统一确认框替换浏览器原生 confirm */
  const [pending, setPending] = useState<{ r: AdminReport; action: Action } | null>(null);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    listAdminReports({ status, page, pageSize: 20 })
      .then((res) => {
        if (!cancelled)
          setData({ items: res.items, total: res.total, hasMore: res.hasMore });
      })
      .catch(() => {
        if (!cancelled) toast("加载举报列表失败", "error");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [status, page]);

  const decide = async (
    r: AdminReport,
    approved: boolean,
    action: Action = "none",
  ) => {
    // 通过且需要处置时，先弹统一确认框（内容处置只能后台再恢复）
    if (approved && action !== "none") {
      setPending({ r, action });

      return;
    }
    await perform(r, approved, action);
  };

  const perform = async (r: AdminReport, approved: boolean, action: Action) => {
    setBusyId(r.id);
    try {
      const updated = await handleAdminReport(r.id, {
        status: approved ? "approved" : "rejected",
        action,
      });

      toast(
        approved
          ? `已通过${updated.sideEffects?.length ? `，${updated.sideEffects.join("；")}` : ""}`
          : "已驳回",
        "success",
      );
      // 当前 tab 下已处理，直接移出列表
      setData(
        (d) =>
          d && {
            ...d,
            items: d.items.filter((x) => x.id !== updated.id),
            total: d.total - 1,
          },
      );
    } catch (e) {
      errorToast(e);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        desc="通过时可同时处置被举报内容；驳回只改状态"
        title="举报处理"
      />

      <div className="flex items-center gap-1.5 mb-4">
        {STATUS_TABS.map((t) => (
          <button
            key={t.key}
            className={`px-3 py-1.5 rounded-lg text-xs transition-colors ${
              status === t.key
                ? "bg-neutral-900 text-white"
                : "bg-white text-neutral-500 border border-neutral-100 hover:bg-neutral-50"
            }`}
            onClick={() => {
              setStatus(t.key);
              setPage(1);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Card>
        {loading ? (
          <Loading />
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            text={status === "pending" ? "暂无待处理举报" : "暂无记录"}
          />
        ) : (
          <>
            <div className="divide-y divide-neutral-50">
              {data.items.map((r) => (
                <div key={r.id} className="p-4">
                  <div className="flex items-start gap-2">
                    <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-500">
                      {TARGET_LABEL[r.targetType] ?? r.targetType}
                    </span>
                    <span className="text-sm font-medium text-neutral-900 flex-1 min-w-0">
                      {r.targetSummary || "（对象已不存在）"}
                    </span>
                    <span className="shrink-0 text-[10px] text-neutral-300 tabular-nums">
                      {r.createdAt?.slice(0, 16).replace("T", " ")}
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-neutral-600">
                    原因：{r.reason}
                    {r.description && (
                      <span className="text-neutral-400">
                        {" "}
                        · {r.description}
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-[10px] text-neutral-300">
                    举报人：{r.reporterName}
                    {r.handledAt &&
                      ` · 处理于 ${r.handledAt.slice(0, 16).replace("T", " ")}`}
                  </p>

                  {r.status === "pending" && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <button
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-emerald-700 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50"
                        disabled={busyId === r.id}
                        onClick={() => decide(r, true, "none")}
                      >
                        <Check size={11} /> 通过（仅改状态）
                      </button>
                      {(r.targetType === "feed" ||
                        r.targetType === "comment") && (
                        <>
                          {r.targetType === "feed" && (
                            <button
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-amber-700 bg-amber-50 hover:bg-amber-100 disabled:opacity-50"
                              disabled={busyId === r.id}
                              onClick={() => decide(r, true, "hide")}
                            >
                              <EyeOff size={11} /> 下架内容
                            </button>
                          )}
                          <button
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-red-600 bg-red-50 hover:bg-red-100 disabled:opacity-50"
                            disabled={busyId === r.id}
                            onClick={() => decide(r, true, "delete")}
                          >
                            <Trash2 size={11} /> 删除内容
                          </button>
                        </>
                      )}
                      <button
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-neutral-500 bg-neutral-100 hover:bg-neutral-200 disabled:opacity-50"
                        disabled={busyId === r.id}
                        onClick={() => decide(r, false)}
                      >
                        <X size={11} /> 驳回
                      </button>
                    </div>
                  )}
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
        danger
        desc={`通过后将对被举报${pending ? TARGET_LABEL[pending.r.targetType] ?? "对象" : "内容"}执行${
          pending?.action === "delete" ? "删除" : "下架"
        }；下架可后台恢复，删除为软删。`}
        open={pending !== null}
        title={
          pending
            ? `确认${pending.action === "delete" ? "删除" : "下架"}该${TARGET_LABEL[pending.r.targetType] ?? "内容"}？`
            : ""
        }
        onCancel={() => setPending(null)}
        onConfirm={async () => {
          if (!pending) return;
          const p = pending;

          setPending(null);
          await perform(p.r, true, p.action);
        }}
      />
    </div>
  );
}

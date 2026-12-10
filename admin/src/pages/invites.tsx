import { useEffect, useState } from "react";
import {
  ClipboardCopy,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  ShieldAlert,
  XCircle,
} from "lucide-react";

import {
  createAdminInvite,
  getAdminMe,
  listAdminInvites,
  revokeAdminInvite,
  type AdminInvite,
  type InviteStatus,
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
} from "@/components/admin/ui";

const STATUS_STYLE: Record<InviteStatus, { label: string; tone: string }> = {
  active: { label: "可用", tone: "bg-emerald-50 text-emerald-600" },
  used: { label: "已使用", tone: "bg-neutral-100 text-neutral-500" },
  revoked: { label: "已作废", tone: "bg-red-50 text-red-500" },
  expired: { label: "已过期", tone: "bg-amber-50 text-amber-600" },
};

const DAY_OPTIONS = [1, 7, 30];

function fmt(value: string | null) {
  return value ? value.replace("T", " ").slice(0, 16) : "—";
}

/** 生成结果弹窗：明文只在这里出现一次 */
function CodeDialog({
  code,
  expiresAt,
  onClose,
}: {
  code: string;
  expiresAt: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast("复制失败，请手动选取", "error");
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/30"
        role="presentation"
        onClick={onClose}
      />
      <div className="relative w-full max-w-md bg-white rounded-2xl p-6 shadow-xl">
        <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900">
          <KeyRound className="text-emerald-500" size={16} />
          邀请码已生成
        </div>
        <p className="mt-3 text-xs text-neutral-500">
          复制后发给对方，对方登录后到「管理员邀请码」页面兑换。出于安全考虑，
          关闭此窗口后将无法再次查看明文。
        </p>
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-4 py-3">
          <span className="flex-1 font-mono text-base tracking-wider text-neutral-900 select-all">
            {code}
          </span>
          <button
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-neutral-600 bg-white border border-neutral-200 hover:border-neutral-400 transition-colors"
            onClick={copy}
          >
            {copied ? <ClipboardCopy size={12} /> : <Copy size={12} />}
            {copied ? "已复制" : "复制"}
          </button>
        </div>
        <p className="mt-3 text-xs text-neutral-400">
          有效期至 {fmt(expiresAt)}，仅可使用一次
        </p>
        <div className="mt-5 flex justify-end">
          <button
            className="px-4 py-1.5 rounded-lg text-xs text-white bg-neutral-900 hover:bg-neutral-800"
            onClick={onClose}
          >
            我已保存
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminInvitesPage() {
  const [isSuper, setIsSuper] = useState<boolean | null>(null);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{
    items: AdminInvite[];
    total: number;
    hasMore: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [days, setDays] = useState(7);
  const [created, setCreated] = useState<{
    code: string;
    expiresAt: string;
  } | null>(null);
  const [revoking, setRevoking] = useState<AdminInvite | null>(null);

  useEffect(() => {
    getAdminMe()
      .then((me) => setIsSuper(me.superAdmin))
      .catch(() => setIsSuper(false));
  }, []);

  useEffect(() => {
    if (!isSuper) return;
    let cancelled = false;

    setLoading(true);
    listAdminInvites({ page, pageSize: 20 })
      .then((res) => {
        if (!cancelled)
          setData({ items: res.items, total: res.total, hasMore: res.hasMore });
      })
      .catch(() => {
        if (!cancelled) toast("加载邀请码失败", "error");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isSuper, page]);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const res = await createAdminInvite(days);

      setCreated({ code: res.code, expiresAt: res.expiresAt });
      setPage(1);
      const fresh = await listAdminInvites({ page: 1, pageSize: 20 });

      setData({
        items: fresh.items,
        total: fresh.total,
        hasMore: fresh.hasMore,
      });
    } catch (e) {
      errorToast(e, "生成失败");
    } finally {
      setCreating(false);
    }
  };

  const applyRevoke = async () => {
    if (!revoking) return;
    try {
      const updated = await revokeAdminInvite(revoking.id);

      setData(
        (d) =>
          d && {
            ...d,
            items: d.items.map((i) => (i.id === updated.id ? updated : i)),
          },
      );
      toast("邀请码已作废", "success");
      setRevoking(null);
    } catch (e) {
      errorToast(e, "作废失败");
    }
  };

  if (isSuper === null) {
    return (
      <div>
        <PageHeader desc="仅超级管理员可管理" title="邀请码管理" />
        <Card>
          <Loading />
        </Card>
      </div>
    );
  }

  if (!isSuper) {
    return (
      <div>
        <PageHeader desc="仅超级管理员可管理" title="邀请码管理" />
        <Card className="p-10 text-center">
          <ShieldAlert className="mx-auto text-neutral-300" size={28} />
          <p className="mt-3 text-sm text-neutral-500">
            只有超级管理员可以生成或作废管理员邀请码
          </p>
          <p className="mt-1 text-xs text-neutral-400">
            如需新增管理员，请联系超级管理员生成邀请码
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        desc="邀请码一次性有效，用户兑换后即成为管理员；邀请码明文仅在生成时显示一次"
        title="邀请码管理"
      />

      <Card className="p-4 mb-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-neutral-500">有效期</span>
          <div className="flex items-center gap-1">
            {DAY_OPTIONS.map((d) => (
              <button
                key={d}
                className={`px-3 py-1.5 rounded-lg text-xs transition-colors ${
                  days === d
                    ? "bg-neutral-900 text-white"
                    : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"
                }`}
                onClick={() => setDays(d)}
              >
                {d} 天
              </button>
            ))}
          </div>
          <button
            className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50"
            disabled={creating}
            onClick={handleCreate}
          >
            {creating ? (
              <Loader2 className="animate-spin" size={12} />
            ) : (
              <Plus size={12} />
            )}
            生成邀请码
          </button>
        </div>
      </Card>

      <Card>
        {loading ? (
          <Loading />
        ) : !data || data.items.length === 0 ? (
          <EmptyState text="还没有生成过邀请码" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm">
                <thead>
                  <tr className="text-left text-[11px] text-neutral-400 border-b border-neutral-100">
                    <th className="px-4 py-2.5 font-normal">状态</th>
                    <th className="px-4 py-2.5 font-normal">生成人</th>
                    <th className="px-4 py-2.5 font-normal">生成时间</th>
                    <th className="px-4 py-2.5 font-normal">有效期至</th>
                    <th className="px-4 py-2.5 font-normal">使用人</th>
                    <th className="px-4 py-2.5 font-normal text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((inv) => {
                    const style = STATUS_STYLE[inv.status];

                    return (
                      <tr
                        key={inv.id}
                        className="border-b border-neutral-50 last:border-0"
                      >
                        <td className="px-4 py-3">
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded ${style.tone}`}
                          >
                            {style.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-neutral-600">
                          {inv.createdByName ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-xs text-neutral-400 tabular-nums">
                          {fmt(inv.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-xs text-neutral-400 tabular-nums">
                          {fmt(inv.expiresAt)}
                        </td>
                        <td className="px-4 py-3 text-neutral-600">
                          {inv.usedByName ?? (inv.status === "used" ? "—" : "")}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end">
                            {inv.status === "active" ? (
                              <button
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-red-500 bg-red-50 hover:bg-red-100"
                                onClick={() => setRevoking(inv)}
                              >
                                <XCircle size={11} /> 作废
                              </button>
                            ) : (
                              <span className="text-[11px] text-neutral-300">
                                —
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <Pagination
                hasMore={data.hasMore}
                page={page}
                total={data.total}
                onChange={setPage}
              />
            </div>
          </>
        )}
      </Card>

      {created && (
        <CodeDialog
          code={created.code}
          expiresAt={created.expiresAt}
          onClose={() => setCreated(null)}
        />
      )}

      <ConfirmDialog
        confirmText="作废"
        desc="作废后该邀请码立即失效，已使用的不受影响。"
        open={revoking !== null}
        title="作废这个邀请码？"
        onCancel={() => setRevoking(null)}
        onConfirm={applyRevoke}
      />
    </div>
  );
}

import { useEffect, useState } from "react";

import { listAdminLogs, type AdminLogEntry } from "@/api/admin";
import { toast } from "@/components/toast";
import {
  Card,
  EmptyState,
  Loading,
  PageHeader,
  Pagination,
  SearchInput,
} from "@/components/admin/ui";

/** 操作类型的中文标签；未知动作按原样显示 */
const ACTION_LABEL: Record<string, string> = {
  ban_user: "冻结用户",
  unban_user: "解冻用户",
  update_role: "修改角色",
  grant_super_admin: "授予超管",
  revoke_super_admin: "撤销超管",
  create_admin_invite: "生成邀请码",
  revoke_admin_invite: "作废邀请码",
  redeem_admin_invite: "兑换邀请码",
  handle_report: "处理举报",
  hide_feed_item: "下架帖子",
  restore_feed_item: "恢复帖子",
  delete_feed_item: "删除帖子",
  update_feed_item: "修改帖子",
  delete_comment: "删除评论",
  restore_comment: "恢复评论",
  update_setting: "修改设置",
};

function fmt(value: string | null) {
  return value ? value.replace("T", " ").slice(0, 19) : "—";
}

function prettyJson(value: AdminLogEntry["oldValue"]) {
  if (value == null) return null;

  return typeof value === "string" ? value : JSON.stringify(value);
}

function DiffCell({ entry }: { entry: AdminLogEntry }) {
  const before = prettyJson(entry.oldValue);
  const after = prettyJson(entry.newValue);

  if (!before && !after) {
    return <span className="text-[11px] text-neutral-300">—</span>;
  }

  return (
    <div className="max-w-[260px] space-y-0.5 text-[10px] font-mono text-neutral-500">
      {before && (
        <p className="truncate" title={before}>
          <span className="text-neutral-300">旧 </span>
          {before}
        </p>
      )}
      {after && (
        <p className="truncate" title={after}>
          <span className="text-neutral-300">新 </span>
          {after}
        </p>
      )}
    </div>
  );
}

export default function AdminLogsPage() {
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{
    items: AdminLogEntry[];
    total: number;
    hasMore: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setPage(1), 400);

    return () => clearTimeout(t);
  }, [keyword]);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    listAdminLogs({ keyword: keyword || undefined, page, pageSize: 20 })
      .then((res) => {
        if (!cancelled)
          setData({ items: res.items, total: res.total, hasMore: res.hasMore });
      })
      .catch(() => {
        if (!cancelled) toast("加载操作日志失败", "error");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [keyword, page]);

  return (
    <div>
      <PageHeader
        desc="后台所有敏感操作（冻结、改角色、内容处置、邀请码、设置）的后台审计记录"
        title="操作日志"
      />

      <div className="flex items-center gap-3 mb-4">
        <SearchInput
          placeholder="搜索操作 / 操作人 / 目标 ID"
          value={keyword}
          onChange={setKeyword}
        />
      </div>

      <Card>
        {loading ? (
          <Loading />
        ) : !data || data.items.length === 0 ? (
          <EmptyState text="暂无操作记录" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="text-left text-[11px] text-neutral-400 border-b border-neutral-100">
                    <th className="px-4 py-2.5 font-normal">时间</th>
                    <th className="px-4 py-2.5 font-normal">操作人</th>
                    <th className="px-4 py-2.5 font-normal">操作</th>
                    <th className="px-4 py-2.5 font-normal">对象</th>
                    <th className="px-4 py-2.5 font-normal">变更</th>
                    <th className="px-4 py-2.5 font-normal">IP</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((log) => (
                    <tr
                      key={log.id}
                      className="border-b border-neutral-50 last:border-0 align-top"
                    >
                      <td className="px-4 py-3 text-xs text-neutral-400 tabular-nums whitespace-nowrap">
                        {fmt(log.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-neutral-600">
                        {log.adminName ?? log.adminAccount ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 whitespace-nowrap">
                          {ACTION_LABEL[log.action] ?? log.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-neutral-500">
                        <p>{log.targetType ?? "—"}</p>
                        {log.targetId && (
                          <p
                            className="text-[10px] text-neutral-300 truncate max-w-[160px]"
                            title={log.targetId}
                          >
                            {log.targetId}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <DiffCell entry={log} />
                      </td>
                      <td className="px-4 py-3 text-[11px] text-neutral-400 tabular-nums">
                        {log.ip ?? "—"}
                      </td>
                    </tr>
                  ))}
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
    </div>
  );
}

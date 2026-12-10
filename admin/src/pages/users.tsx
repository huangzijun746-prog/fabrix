import { useEffect, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Crown,
  ShieldCheck,
  UserCheck,
  UserX,
} from "lucide-react";

import {
  AdminUser,
  getAdminMe,
  listAdminUsers,
  updateUserRole,
  updateUserStatus,
  updateUserSuperAdmin,
} from "@/api/admin";
import { useAuthStore } from "@/store/auth";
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

const ROLE_LABEL: Record<string, string> = {
  user: "用户",
  studio: "工作室",
  admin: "管理员",
};

function RoleBadge({ role }: { role: string }) {
  const tone =
    role === "admin"
      ? "bg-neutral-900 text-white"
      : role === "studio"
        ? "bg-blue-50 text-blue-600"
        : "bg-neutral-100 text-neutral-500";

  return (
    <span
      className={`text-[10px] px-1.5 py-0.5 rounded whitespace-nowrap ${tone}`}
    >
      {ROLE_LABEL[role] ?? role}
    </span>
  );
}

function SuperAdminBadge() {
  return (
    <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-600 whitespace-nowrap">
      <Crown size={10} /> 超级管理员
    </span>
  );
}

export default function AdminUsersPage() {
  const me = useAuthStore((s) => s.user);
  const [callerIsSuper, setCallerIsSuper] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{
    items: AdminUser[];
    total: number;
    hasMore: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<
    | { type: "status"; user: AdminUser; next: boolean }
    | { type: "role"; user: AdminUser; next: string }
    | { type: "super"; user: AdminUser; next: boolean }
    | null
  >(null);

  // 当前登录者是否为超级管理员：决定“授予管理员 / 超管”按钮是否可用
  useEffect(() => {
    getAdminMe()
      .then((res) => setCallerIsSuper(res.superAdmin))
      .catch(() => setCallerIsSuper(false));
  }, []);

  // 搜索防抖
  useEffect(() => {
    const t = setTimeout(() => setPage(1), 400);

    return () => clearTimeout(t);
  }, [keyword]);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    listAdminUsers({ keyword: keyword || undefined, page, pageSize: 20 })
      .then((res) => {
        if (!cancelled)
          setData({ items: res.items, total: res.total, hasMore: res.hasMore });
      })
      .catch(() => {
        if (!cancelled) toast("加载用户列表失败", "error");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [keyword, page]);

  const apply = async () => {
    if (!pending) return;
    const { user, type } = pending;

    try {
      let updated: AdminUser;

      if (type === "status") {
        updated = await updateUserStatus(user.id, pending.next);
        toast(pending.next ? "已解冻" : "已冻结", "success");
      } else if (type === "role") {
        updated = await updateUserRole(user.id, pending.next);
        toast("角色已更新", "success");
      } else {
        updated = await updateUserSuperAdmin(user.id, pending.next);
        toast(
          pending.next ? "已设为超级管理员" : "已撤销超级管理员",
          "success",
        );
      }
      setData(
        (d) =>
          d && {
            ...d,
            items: d.items.map((u) => (u.id === updated.id ? updated : u)),
          },
      );
      setPending(null);
    } catch (e) {
      errorToast(e);
    }
  };

  return (
    <div>
      <PageHeader
        desc="账号状态与角色变更（以数据库角色为准，随时生效）"
        title="用户管理"
      />

      <div className="flex items-center gap-3 mb-4">
        <SearchInput
          placeholder="搜索账号 / 昵称 / 手机号"
          value={keyword}
          onChange={setKeyword}
        />
      </div>

      <Card>
        {loading ? (
          <Loading />
        ) : !data || data.items.length === 0 ? (
          <EmptyState text="没有匹配的用户" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-sm">
                <thead>
                  <tr className="text-left text-[11px] text-neutral-400 border-b border-neutral-100">
                    <th className="px-4 py-2.5 font-normal">账号</th>
                    <th className="px-4 py-2.5 font-normal">昵称</th>
                    <th className="px-4 py-2.5 font-normal">角色</th>
                    <th className="px-4 py-2.5 font-normal">状态</th>
                    <th className="px-4 py-2.5 font-normal">注册时间</th>
                    <th className="px-4 py-2.5 font-normal text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((u) => {
                    const isSelf = u.id === me?.id;

                    return (
                      <tr
                        key={u.id}
                        className="border-b border-neutral-50 last:border-0"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-neutral-100 flex items-center justify-center overflow-hidden shrink-0">
                              {u.avatar ? (
                                <img
                                  alt=""
                                  className="w-full h-full object-cover"
                                  src={u.avatar}
                                />
                              ) : (
                                <span className="text-[10px] text-neutral-500">
                                  {(u.nickname ?? u.account ?? "?")[0]}
                                </span>
                              )}
                            </div>
                            <span className="text-neutral-900">
                              {u.account ?? "—"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-neutral-600">
                          {u.nickname ?? "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1">
                            <RoleBadge role={u.role} />
                            {u.isSuperAdmin && <SuperAdminBadge />}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {u.isActive ? (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-600">
                              <CheckCircle2 size={12} /> 正常
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-red-500">
                              <Ban size={12} /> 已冻结
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-neutral-400 tabular-nums">
                          {u.createdAt ? u.createdAt.slice(0, 10) : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              className={`inline-flex shrink-0 items-center gap-1 px-2 py-1 rounded-lg text-[11px] whitespace-nowrap transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                                u.isActive
                                  ? "text-red-500 bg-red-50 hover:bg-red-100"
                                  : "text-emerald-600 bg-emerald-50 hover:bg-emerald-100"
                              }`}
                              disabled={isSelf && u.isActive}
                              title={
                                isSelf ? "不能修改自己的账号状态" : undefined
                              }
                              onClick={() =>
                                setPending({
                                  type: "status",
                                  user: u,
                                  next: !u.isActive,
                                })
                              }
                            >
                              {u.isActive ? (
                                <UserX size={11} />
                              ) : (
                                <UserCheck size={11} />
                              )}
                              {u.isActive ? "冻结" : "解冻"}
                            </button>
                            {u.role === "admin" ? (
                              <>
                                {callerIsSuper && !u.isSuperAdmin && (
                                  <button
                                    className="inline-flex shrink-0 items-center gap-1 px-2 py-1 rounded-lg text-[11px] whitespace-nowrap text-amber-600 bg-amber-50 hover:bg-amber-100"
                                    onClick={() =>
                                      setPending({
                                        type: "super",
                                        user: u,
                                        next: true,
                                      })
                                    }
                                  >
                                    <Crown size={11} /> 设为超管
                                  </button>
                                )}
                                {callerIsSuper && u.isSuperAdmin && (
                                  <button
                                    className="inline-flex shrink-0 items-center gap-1 px-2 py-1 rounded-lg text-[11px] whitespace-nowrap text-neutral-500 bg-neutral-100 hover:bg-neutral-200"
                                    onClick={() =>
                                      setPending({
                                        type: "super",
                                        user: u,
                                        next: false,
                                      })
                                    }
                                  >
                                    撤销超管
                                  </button>
                                )}
                                <button
                                  className="inline-flex shrink-0 items-center gap-1 px-2 py-1 rounded-lg text-[11px] whitespace-nowrap text-neutral-500 bg-neutral-100 hover:bg-neutral-200 disabled:opacity-40 disabled:cursor-not-allowed"
                                  disabled={isSelf || u.isSuperAdmin}
                                  title={
                                    isSelf
                                      ? "不能修改自己的角色"
                                      : u.isSuperAdmin
                                        ? "超级管理员的角色不能被修改"
                                        : undefined
                                  }
                                  onClick={() =>
                                    setPending({
                                      type: "role",
                                      user: u,
                                      next: "user",
                                    })
                                  }
                                >
                                  降为用户
                                </button>
                              </>
                            ) : (
                              <button
                                className="inline-flex shrink-0 items-center gap-1 px-2 py-1 rounded-lg text-[11px] whitespace-nowrap text-neutral-500 bg-neutral-100 hover:bg-neutral-200 disabled:opacity-40 disabled:cursor-not-allowed"
                                disabled={!callerIsSuper}
                                title={
                                  callerIsSuper
                                    ? undefined
                                    : "只有超级管理员可以授予管理员角色，请用邀请码"
                                }
                                onClick={() =>
                                  setPending({
                                    type: "role",
                                    user: u,
                                    next: "admin",
                                  })
                                }
                              >
                                <ShieldCheck size={11} /> 设为管理员
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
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
        confirmText={
          pending?.type === "status"
            ? pending.next
              ? "解冻"
              : "冻结"
            : pending?.type === "super"
              ? pending.next
                ? "设为超管"
                : "撤销超管"
              : "确定"
        }
        danger={
          pending?.type === "status"
            ? pending.next === false
            : pending?.type === "super"
              ? pending.next === false
              : pending?.next === "user"
        }
        desc={
          pending?.type === "status"
            ? "冻结后该账号将立即无法登录和调用接口，需重新解冻才能恢复。"
            : pending?.type === "super"
              ? "超级管理员可以生成和作废管理员邀请码，也可以直接授予管理员角色。请只授予可信人员。"
              : "角色变更立即生效，无需对方重新登录；设为管理员后可访问后台。"
        }
        open={pending !== null}
        title={
          pending?.type === "status"
            ? pending.next
              ? "解冻该账号？"
              : "冻结该账号？"
            : pending?.type === "super"
              ? pending.next
                ? "设为超级管理员？"
                : "撤销超级管理员？"
              : pending?.next === "admin"
                ? "设为管理员？"
                : "降为用户？"
        }
        onCancel={() => setPending(null)}
        onConfirm={apply}
      />
    </div>
  );
}

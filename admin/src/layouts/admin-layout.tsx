import { useState, useEffect } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  FileText,
  MessageSquare,
  Flag,
  LogOut,
  Menu,
  X,
  KeyRound,
  ListChecks,
  Settings2,
} from "lucide-react";

import { useAuthStore } from "@/store/auth";
import { logoutAdmin } from "@/api/auth";
import { getAdminMe } from "@/api/admin";

/**
 * 后台布局 —— 与 C 端 AppShell 完全分离：
 * 左侧导航 + 右侧内容，移动端抽屉导航。桌面优先（后台一般不手机操作）。
 */
const baseNavItems = [
  { to: "/", label: "概览", icon: LayoutDashboard, end: true },
  { to: "/users", label: "用户管理", icon: Users },
  { to: "/posts", label: "内容审核", icon: FileText },
  { to: "/comments", label: "评论管理", icon: MessageSquare },
  { to: "/reports", label: "举报处理", icon: Flag },
  { to: "/logs", label: "操作日志", icon: ListChecks },
  { to: "/settings", label: "系统设置", icon: Settings2 },
];

/** 顶栏左侧的品牌位：与用户端 AppShell 的顶栏结构对应 */

function NavItems({
  onNavigate,
  superAdmin,
}: {
  onNavigate?: () => void;
  superAdmin: boolean;
}) {
  // 邀请码仅超级管理员可见；后端同样以 @RequireRole(superAdmin=true) 兜底
  const items = superAdmin
    ? [
        ...baseNavItems,
        {
          to: "/invites",
          label: "邀请码管理",
          icon: KeyRound,
          end: false,
        },
      ]
    : baseNavItems;

  return (
    <>
      <p className="px-3 pb-2 text-[10px] tracking-widest uppercase text-neutral-300">
        菜单
      </p>
      {items.map((item) => (
        <NavLink
          key={item.to}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${
              isActive
                ? "bg-neutral-900 text-white"
                : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
            }`
          }
          end={item.end}
          to={item.to}
          onClick={onNavigate}
        >
          {({ isActive }) => (
            <>
              <span className={isActive ? "text-white" : "text-neutral-400"}>
                <item.icon size={16} />
              </span>
              {item.label}
            </>
          )}
        </NavLink>
      ))}
    </>
  );
}

export default function AdminLayout() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // 超管标记只在服务端可知（本地缓存里没有），进入后台时复核一次
  const [superAdmin, setSuperAdmin] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getAdminMe()
      .then((me) => {
        if (!cancelled) setSuperAdmin(me.superAdmin);
      })
      .catch(() => {
        // 403 等异常由页面自己提示，这里静默即可
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = async () => {
    await logoutAdmin();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      {/* 移动端顶栏 */}
      <header className="lg:hidden sticky top-0 z-40 flex items-center gap-3 h-12 px-4 bg-white/80 backdrop-blur-xl border-b border-neutral-100">
        <button
          className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500"
          onClick={() => setDrawerOpen(true)}
        >
          <Menu size={15} />
        </button>
        <span className="text-sm font-semibold">管理后台</span>
        <span className="ml-auto text-xs text-neutral-400">
          {user?.nickname}
        </span>
      </header>

      {/* 移动端抽屉 */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-black/30"
            role="presentation"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute left-0 top-0 bottom-0 w-64 bg-white px-3 py-4 flex flex-col">
            <div className="flex items-center justify-between px-2 pb-3">
              <span className="text-base font-semibold tracking-tight">
                衣见倾心
              </span>
              <button
                className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500"
                onClick={() => setDrawerOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <NavItems
                superAdmin={superAdmin}
                onNavigate={() => setDrawerOpen(false)}
              />
            </div>
          </div>
        </div>
      )}

      <div className="flex">
        {/* 桌面侧栏 */}
        <aside className="hidden lg:flex flex-col fixed top-0 left-0 h-screen w-60 xl:w-64 border-r border-neutral-100 bg-white z-40">
          <div className="px-5 py-5 border-b border-neutral-100">
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight">
                衣见倾心
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-900 text-white">
                ADMIN
              </span>
            </div>
          </div>

          <div className="px-4 py-4 border-b border-neutral-50">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-neutral-100 flex items-center justify-center shrink-0 overflow-hidden">
                {user?.avatar ? (
                  <img
                    alt=""
                    className="w-full h-full object-cover"
                    src={user.avatar}
                  />
                ) : (
                  <span className="text-sm font-semibold text-neutral-600">
                    {user?.nickname?.[0] ?? "A"}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-neutral-900 truncate">
                  {user?.nickname}
                </p>
                <p className="text-[10px] text-neutral-400">
                  {superAdmin ? "超级管理员" : "管理员"}
                </p>
              </div>
            </div>
          </div>

          <nav className="px-3 py-3 space-y-0.5">
            <NavItems superAdmin={superAdmin} />
          </nav>

          <div className="flex-1" />

          <div className="mx-3 mb-3 space-y-0.5">
            <button
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-neutral-400 hover:text-neutral-600 hover:bg-neutral-50 transition-colors"
              onClick={handleLogout}
            >
              <LogOut className="text-neutral-400" size={14} />
              退出登录
            </button>
          </div>
        </aside>

        {/* 内容区 */}
        <main className="flex-1 lg:ml-60 xl:ml-64 min-w-0">
          <div className="hidden lg:flex items-center justify-between px-8 h-12 sticky top-0 z-30 bg-neutral-50/80 backdrop-blur-xl border-b border-neutral-100/60">
            <span className="text-sm font-medium text-neutral-500">
              管理后台
            </span>
            <span className="text-xs text-neutral-400">
              {superAdmin ? "超级管理员会话" : "管理员会话"} · 与用户端互不影响
            </span>
          </div>
          <div className="p-6 lg:p-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

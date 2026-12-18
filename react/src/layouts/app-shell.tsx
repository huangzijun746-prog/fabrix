import { useEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Bell, Layers } from "lucide-react";

import { useAuthStore } from "@/store/auth";
import { useNotificationStore } from "@/store/notification";
import { logout } from "@/api/auth";
import BottomTab from "@/components/bottom-tab";
import { useWeather, useSchedule } from "@/hooks/use-feed";
import { localToday } from "@/lib/format";
import CameraFab from "@/components/camera-fab";

const navItems = [
  {
    key: "feed",
    path: "/feed",
    label: "首页",
    icon: (a: boolean) => (
      <svg
        fill="none"
        height="18"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={a ? 2.2 : 1.8}
        viewBox="0 0 24 24"
        width="18"
      >
        <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5z" />
        <path d="M9 21V12h6v9" />
      </svg>
    ),
  },
  {
    key: "outfit",
    path: "/outfit",
    label: "搭配",
    icon: (a: boolean) => (
      <svg
        fill="none"
        height="18"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={a ? 2.2 : 1.8}
        viewBox="0 0 24 24"
        width="18"
      >
        <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />
        <path d="M12 8.5 12.9 10.6 15 11.5 12.9 12.4 12 14.5 11.1 12.4 9 11.5 11.1 10.6z" />
      </svg>
    ),
  },
  {
    key: "studio",
    path: "/studio",
    label: "画布",
    icon: (a: boolean) => (
      <Layers size={18} strokeWidth={a ? 2.2 : 1.8} />
    ),
  },
  {
    key: "wardrobe",
    path: "/wardrobe",
    label: "衣橱",
    icon: (a: boolean) => (
      <svg
        fill="none"
        height="18"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={a ? 2.2 : 1.8}
        viewBox="0 0 24 24"
        width="18"
      >
        <rect height="18" rx="2" width="20" x="2" y="3" />
        <line x1="12" x2="12" y1="3" y2="21" />
        <path d="M7 12c0-1.1.9-2 2-2h.5" />
        <path d="M17 12c0-1.1-.9-2-2-2h-.5" />
      </svg>
    ),
  },
  {
    key: "notifications",
    path: "/notifications",
    label: "消息",
    icon: (a: boolean) => (
      <Bell size={18} strokeWidth={a ? 2.2 : 1.8} />
    ),
  },
  {
    key: "profile",
    path: "/profile",
    label: "我的",
    icon: (a: boolean) => (
      <svg
        fill="none"
        height="18"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={a ? 2.2 : 1.8}
        viewBox="0 0 24 24"
        width="18"
      >
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
];

const pageTitles: Record<string, string> = {
  "/feed": "首页",
  "/wardrobe": "衣橱",
  "/outfit": "搭配",
  "/studio": "穿搭画布",
  "/notifications": "消息通知",
  "/profile": "我的",
};

const quickActions = [
  {
    label: "拍照入库",
    desc: "识别新衣物",
    path: "/wardrobe",
    icon: (
      <svg
        fill="none"
        height="15"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
        viewBox="0 0 24 24"
        width="15"
      >
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
        <circle cx="12" cy="13" r="4" />
      </svg>
    ),
  },
  {
    label: "AI 搭配",
    desc: "今日推荐",
    path: "/outfit",
    icon: (
      <svg
        fill="none"
        height="15"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
        viewBox="0 0 24 24"
        width="15"
      >
        <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />
      </svg>
    ),
  },
  {
    label: "穿搭画布",
    desc: "杂志拼贴大片",
    path: "/studio",
    icon: <Layers size={15} strokeWidth={1.8} />,
  },
];

export default function AppShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, clearAuth } = useAuthStore();
  const { unreadCount, fetchUnreadCount, clearUnread } = useNotificationStore();

  useEffect(() => {
    fetchUnreadCount();
  }, [pathname, fetchUnreadCount]);

  useEffect(() => {
    const onFocus = () => fetchUnreadCount();
    const timer = setInterval(() => fetchUnreadCount(), 60_000);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchUnreadCount]);

  const handleLogout = async () => {
    await logout(); // 通知服务端使 token 失效（fire-and-forget）
    clearUnread();
    clearAuth(); // 清除 localStorage + Zustand store
    navigate("/");
  };
  const pageTitle = pageTitles[pathname] ?? "衣见倾心";
  const { data: weather } = useWeather();
  const { data: schedule } = useSchedule();
  // 接口返回的是「今天及以后」的近期日程，直接渲染会把明天的安排也放进
  // 「今日概览」；这里只保留今天的。
  const todaySchedule = schedule.filter((ev) => ev.date === localToday());

  return (
    <div className="bg-neutral-50 min-h-screen text-neutral-900">
      {/* ── Mobile top header ─────────────────── */}
      <header className="lg:hidden sticky top-0 z-40 bg-white/30 backdrop-blur-xl border-b border-neutral-100/20">
        <div className="flex items-center justify-between px-4 h-12">
          <div className="flex items-center">
            <span className="text-base font-semibold tracking-tight">
              衣见倾心
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              aria-label="消息通知"
              className="relative w-8 h-8 rounded-full flex items-center justify-center text-neutral-600 hover:bg-neutral-100/80 transition-colors"
              onClick={() => navigate("/notifications")}
            >
              <Bell size={17} />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-red-500 text-white text-[9px] font-semibold flex items-center justify-center leading-none tabular-nums">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>
            <button
              className="w-7 h-7 rounded-full bg-neutral-200 flex items-center justify-center text-xs font-medium text-neutral-600 overflow-hidden"
              onClick={() => navigate("/profile")}
            >
              {user?.avatar ? (
                <img
                  alt=""
                  className="w-full h-full object-cover"
                  src={user.avatar}
                />
              ) : (
                (user?.nickname?.[0] ?? "我")
              )}
            </button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* ── Desktop left sidebar ─────────────── */}
        <aside className="hidden lg:flex flex-col fixed top-0 left-0 h-screen w-60 xl:w-64 border-r border-neutral-100 bg-white z-40 overflow-y-auto">
          <div className="px-5 py-5 border-b border-neutral-100">
            <div className="flex items-center">
              <span className="text-base font-semibold tracking-tight text-neutral-900">
                衣见倾心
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
                    {user?.nickname?.[0] ?? "我"}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-neutral-900 truncate">
                  {user?.nickname}
                </p>
                <p className="text-[10px] text-neutral-400 truncate">
                  {user?.phone}
                </p>
              </div>
            </div>
          </div>

          <nav className="px-3 py-3 space-y-0.5">
            <p className="text-[10px] tracking-widest uppercase text-neutral-300 px-3 pb-2">
              菜单
            </p>
            {navItems.map((item) => {
              const active = pathname === item.path;

              return (
                <button
                  key={item.key}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all ${
                    active
                      ? "bg-neutral-900 text-white"
                      : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
                  }`}
                  onClick={() => navigate(item.path)}
                >
                  <span className={active ? "text-white" : "text-neutral-400"}>
                    {item.icon(active)}
                  </span>
                  <span className="flex-1 text-left">{item.label}</span>
                  {item.key === "notifications" && unreadCount > 0 && (
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full leading-none tabular-nums ${
                        active
                          ? "bg-white text-neutral-900"
                          : "bg-red-500 text-white"
                      }`}
                    >
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex-1" />

          <div className="mx-3 mb-3 p-4 bg-neutral-50 rounded-2xl border border-neutral-100">
            <p className="text-[10px] tracking-widest uppercase text-neutral-400 mb-3">
              今日概览
            </p>
            {weather && (
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-9 h-9 rounded-xl bg-white border border-neutral-100 flex items-center justify-center">
                  <svg
                    fill="none"
                    height="16"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.8"
                    viewBox="0 0 24 24"
                    width="16"
                  >
                    <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-semibold text-neutral-900">
                    {weather.temp}
                  </p>
                  <p className="text-[10px] text-neutral-400">
                    {weather.condition} · {weather.city}
                  </p>
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              {todaySchedule.length > 0 ? (
                todaySchedule.map((ev, i) => (
                  <div key={ev.id} className="flex items-center gap-2">
                    <div
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${i % 2 === 0 ? "bg-blue-400" : "bg-amber-400"}`}
                    />
                    <span className="text-[10px] text-neutral-400">
                      {ev.time}
                    </span>
                    <span className="text-[10px] text-neutral-700">
                      {ev.label}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-[10px] text-neutral-300">今日暂无日程</p>
              )}
            </div>
          </div>

          <div className="mx-3 mb-3 p-4 bg-neutral-50 rounded-2xl border border-neutral-100">
            <p className="text-[10px] tracking-widest uppercase text-neutral-400 mb-2">
              快速操作
            </p>
            {quickActions.map((a) => (
              <button
                key={a.label}
                className="w-full flex items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-white transition-colors group text-left"
                onClick={() => navigate(a.path)}
              >
                <div className="w-6 h-6 rounded-lg bg-white group-hover:bg-neutral-100 border border-neutral-100 flex items-center justify-center shrink-0 text-neutral-500 transition-colors">
                  {a.icon}
                </div>
                <div>
                  <p className="text-xs font-medium text-neutral-900">
                    {a.label}
                  </p>
                  <p className="text-[10px] text-neutral-400">{a.desc}</p>
                </div>
              </button>
            ))}
          </div>

          <button
            className="flex items-center gap-2 mx-3 mb-5 px-3 py-2 rounded-xl text-xs text-neutral-400 hover:text-neutral-600 hover:bg-neutral-50 transition-colors"
            onClick={handleLogout}
          >
            <svg
              fill="none"
              height="13"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.8"
              viewBox="0 0 24 24"
              width="13"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" x2="9" y1="12" y2="12" />
            </svg>
            退出登录
          </button>
        </aside>

        {/* ── Main content ─────────────────────── */}
        <div className="flex-1 lg:ml-60 xl:ml-64 min-w-0 flex flex-col">
          <div className="hidden lg:flex items-center justify-between px-8 h-12 sticky top-0 z-30 bg-neutral-50/80 backdrop-blur-xl border-b border-neutral-100/60">
            <h1 className="text-sm font-medium text-neutral-500">
              {pageTitle}
            </h1>
            <button
              aria-label="消息通知"
              onClick={() => navigate("/notifications")}
              className="relative w-8 h-8 rounded-full bg-white border border-neutral-100 flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:border-neutral-300 transition-colors"
            >
              <Bell size={15} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-white text-[9px] font-semibold flex items-center justify-center leading-none tabular-nums">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>
          </div>

          <div className="flex-1">
            <Outlet />
          </div>
        </div>
      </div>

      {/* ── Mobile BottomTab + FAB ────────────── */}
      <div className="lg:hidden">
        <BottomTab />
        {/* 首页：动态 FAB */}
        {pathname === "/feed" && <CameraFab />}
      </div>
    </div>
  );
}

/**
 * 后台路由 —— 只有登录页 + 管理页，没有任何 C 端页面。
 *
 * 必须登录后台：未登录访问 /admin/** 一律回 /login。
 */
import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import RequireAdmin from "@/routes/guards/require-admin";
import AdminLayout from "@/layouts/admin-layout";

const LoginPage = lazy(() => import("@/pages/login"));
const AdminDashboard = lazy(() => import("@/pages/dashboard"));
const AdminUsersPage = lazy(() => import("@/pages/users"));
const AdminPostsPage = lazy(() => import("@/pages/posts"));
const AdminCommentsPage = lazy(() => import("@/pages/comments"));
const AdminReportsPage = lazy(() => import("@/pages/reports"));
const AdminInvitesPage = lazy(() => import("@/pages/invites"));
const AdminLogsPage = lazy(() => import("@/pages/logs"));
const AdminSettingsPage = lazy(() => import("@/pages/settings"));

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50">
      <div className="w-6 h-6 rounded-full border-2 border-neutral-200 border-t-neutral-900 animate-spin" />
    </div>
  );
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<LoginPage />} path="/login" />
        <Route element={<RequireAdmin />}>
          <Route element={<AdminLayout />}>
            <Route element={<AdminDashboard />} path="/" />
            <Route element={<Navigate replace to="/" />} path="/admin" />
            <Route element={<AdminUsersPage />} path="/users" />
            <Route element={<AdminPostsPage />} path="/posts" />
            <Route element={<AdminCommentsPage />} path="/comments" />
            <Route element={<AdminReportsPage />} path="/reports" />
            <Route element={<AdminInvitesPage />} path="/invites" />
            <Route element={<AdminLogsPage />} path="/logs" />
            <Route element={<AdminSettingsPage />} path="/settings" />
          </Route>
        </Route>
        <Route element={<Navigate replace to="/" />} path="*" />
      </Routes>
    </Suspense>
  );
}

import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import PublicLayout from "@/layouts/public-layout";
import AppShell from "@/layouts/app-shell";
import RequireAuth from "@/routes/guards/require-auth";
import RequireGuest from "@/routes/guards/require-guest";

// ── Public pages (code-split) ──────────────────────────────────────────────
const IndexPage = lazy(() => import("@/pages/index"));

// ── Guest-only pages ───────────────────────────────────────────────────────
const LoginPage = lazy(() => import("@/pages/login"));
const RegisterPage = lazy(() => import("@/pages/register"));
const ForgotPasswordPage = lazy(() => import("@/pages/forgot-password"));

// ── Auth-required pages ────────────────────────────────────────────────────
const FeedPage = lazy(() => import("@/pages/feed"));
const WardrobePage = lazy(() => import("@/pages/wardrobe"));
const OutfitPage = lazy(() => import("@/pages/outfit"));
const StudioPage = lazy(() => import("@/pages/studio"));
const ProfilePage = lazy(() => import("@/pages/profile"));
const FeedDetailPage = lazy(() => import("@/pages/feed-detail"));
const UserProfilePage = lazy(() => import("@/pages/user-profile"));
const FollowsPage = lazy(() => import("@/pages/follows"));
const WishlistPage = lazy(() => import("@/pages/wishlist"));
const MyPostsPage = lazy(() => import("@/pages/my-posts"));
const RedeemAdminInvitePage = lazy(() => import("@/pages/redeem-admin-invite"));
const ChangePasswordPage = lazy(() => import("@/pages/change-password"));
const NotificationsPage = lazy(() => import("@/pages/notifications"));

// Simple full-screen spinner shown during lazy load
function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="w-6 h-6 rounded-full border-2 border-neutral-200 border-t-neutral-900 animate-spin" />
    </div>
  );
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* ── Public routes ── */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<IndexPage />} />
        </Route>

        {/* ── Guest-only routes (redirect to /feed if logged in) ── */}
        <Route element={<RequireGuest />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        {/* ── Auth-required routes (redirect to /login if not logged in) ── */}
        <Route element={<RequireAuth />}>
          <Route element={<AppShell />}>
            <Route path="/feed" element={<FeedPage />} />
            <Route path="/feed/:id" element={<FeedDetailPage />} />
            <Route path="/user/:userId" element={<UserProfilePage />} />
            <Route path="/wardrobe" element={<WardrobePage />} />
            <Route path="/outfit" element={<OutfitPage />} />
            <Route path="/studio" element={<StudioPage />} />
            <Route path="/follows" element={<FollowsPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/my-posts" element={<MyPostsPage />} />
            {/* 管理后台已拆为独立应用（admin/），这里只保留邀请码兑换与改密码 */}
            <Route path="/redeem-admin-invite" element={<RedeemAdminInvitePage />} />
            <Route path="/change-password" element={<ChangePasswordPage />} />
          </Route>
        </Route>

        {/* ── Fallback ── */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
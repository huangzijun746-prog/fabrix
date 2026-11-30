import { Navigate, Outlet } from "react-router-dom";
import { useAuthStore } from "@/store/auth";

/**
 * 仅游客可访问的路由守卫（如登录/注册页）
 * 已登录时重定向到 /feed
 */
export default function RequireGuest() {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);

  if (isLoggedIn) {
    return <Navigate to="/feed" replace />;
  }

  return <Outlet />;
}

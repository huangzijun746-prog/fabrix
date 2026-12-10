import { Navigate, Outlet } from "react-router-dom";

import { useAuthStore } from "@/store/auth";

/**
 * 后台路由守卫：本地会话必须存在且角色为 admin。
 * 真正的权限由后端 @RequireRole("admin") 校验，这里只做体验拦截，
 * 避免未登录用户看到后台骨架。页面内会再请求 /admin/me 复核。
 */
export default function RequireAdmin() {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const role = useAuthStore((s) => s.user?.role);

  if (!isLoggedIn || role !== "admin") {
    return <Navigate replace to="/login" />;
  }

  return <Outlet />;
}

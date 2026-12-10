/**
 * 后台应用根组件：
 * - 注册 http 层的错误提示 / 登录失效处理；
 * - 装配 Toast 与路由。
 */
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import AppRoutes from "@/routes";
import ToastContainer, { toast } from "@/components/toast";
import { registerHttpHandlers } from "@/lib/http";
import { useAuthStore } from "@/store/auth";

function HttpErrorBridge() {
  const navigate = useNavigate();
  const clearAuth = useAuthStore((s) => s.clearAuth);

  useEffect(() => {
    registerHttpHandlers(toast, () => {
      clearAuth();
      navigate("/login", { replace: true });
    });
  }, [navigate, clearAuth]);

  return null;
}

export default function App() {
  return (
    <>
      <HttpErrorBridge />
      <ToastContainer />
      <AppRoutes />
    </>
  );
}

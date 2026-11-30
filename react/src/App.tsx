import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import AppRoutes from "@/routes";
import ToastContainer, { toast } from "@/components/toast";
import { registerHttpHandlers, registerRoleUpdater } from "@/lib/http";
import { useAuthStore } from "@/store/auth";

function HttpErrorBridge() {
  const navigate = useNavigate();
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const updateUser = useAuthStore((s) => s.updateUser);

  useEffect(() => {
    // handleApiError 内部会调用此回调：清除 auth + 跳转首页
    registerHttpHandlers(toast, () => {
      clearAuth();
      navigate("/", { replace: true });
    });
    // 刷新 token 后，同步返回的 user role 到 auth store
    registerRoleUpdater((id, role) => {
      updateUser({ id, role: role as any });
    });
  }, [navigate, clearAuth, updateUser]);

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

/**
 * ChangePasswordPage —— 修改登录密码
 *
 * 仅对已设置密码的账号开放（账号密码注册的账号）。
 * 修改成功后后端会让其他设备上的 refresh token 失效，本机 access token 不受影响。
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Loader2, Lock } from "lucide-react";

import { api } from "@/lib/http";
import { toast } from "@/components/toast";

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [loading, setLoading] = useState(false);

  const mismatch = confirm.length > 0 && confirm !== newPassword;
  const canSubmit =
    oldPassword.length > 0 &&
    newPassword.length >= 6 &&
    newPassword === confirm &&
    !loading;

  const submit = async () => {
    if (!canSubmit) return;
    if (newPassword === oldPassword) {
      toast("新密码不能与原密码相同", "error");

      return;
    }
    setLoading(true);
    try {
      await api.post<void>("/v1/users/me/password", {
        oldPassword,
        newPassword,
      });
      toast("密码已更新", "success");
      navigate("/profile");
    } catch {
      // http.ts 已 toast 具体原因
    } finally {
      setLoading(false);
    }
  };

  const field =
    "w-full h-11 pl-10 pr-10 rounded-xl border border-neutral-200 bg-white text-sm text-neutral-900 placeholder:text-neutral-300 focus:outline-none focus:border-neutral-900";

  return (
    <div className="px-5 lg:px-8 py-5">
      <button
        className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-neutral-700 transition-colors mb-5"
        onClick={() => navigate("/profile")}
      >
        <ArrowLeft size={14} /> 返回
      </button>

      <div className="max-w-md">
        <div className="flex items-center gap-2.5 mb-1">
          <Lock className="text-neutral-400" size={16} />
          <h1 className="text-base font-semibold text-neutral-900">修改密码</h1>
        </div>
        <p className="text-xs text-neutral-400 mb-6">
          修改后其他设备需要重新登录；当前设备保持登录。
        </p>

        <div className="bg-white rounded-2xl border border-neutral-100 p-5 space-y-4">
          <div>
            <label
              className="block text-xs font-medium text-neutral-600 mb-1.5"
              htmlFor="old-password"
            >
              原密码
            </label>
            <div className="relative">
              <Lock
                className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-300"
                size={14}
              />
              <input
                autoComplete="current-password"
                className={field}
                id="old-password"
                placeholder="输入当前密码"
                type={showOld ? "text" : "password"}
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
              />
              <button
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-neutral-400 hover:text-neutral-700"
                type="button"
                onClick={() => setShowOld((v) => !v)}
              >
                {showOld ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>

          <div>
            <label
              className="block text-xs font-medium text-neutral-600 mb-1.5"
              htmlFor="new-password"
            >
              新密码
            </label>
            <div className="relative">
              <Lock
                className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-300"
                size={14}
              />
              <input
                autoComplete="new-password"
                className={field}
                id="new-password"
                placeholder="至少 6 位"
                type={showNew ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <button
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-neutral-400 hover:text-neutral-700"
                type="button"
                onClick={() => setShowNew((v) => !v)}
              >
                {showNew ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            {newPassword.length > 0 && newPassword.length < 6 && (
              <p className="mt-1 text-[10px] text-amber-600">密码至少 6 位</p>
            )}
          </div>

          <div>
            <label
              className="block text-xs font-medium text-neutral-600 mb-1.5"
              htmlFor="confirm-password"
            >
              确认新密码
            </label>
            <div className="relative">
              <Lock
                className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-300"
                size={14}
              />
              <input
                autoComplete="new-password"
                className={field}
                id="confirm-password"
                placeholder="再输入一次新密码"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submit();
                }}
              />
            </div>
            {mismatch && (
              <p className="mt-1 text-[10px] text-red-500">
                两次输入的新密码不一致
              </p>
            )}
          </div>

          <button
            className="w-full h-11 rounded-xl text-sm font-medium text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 flex items-center justify-center gap-2"
            disabled={!canSubmit}
            onClick={submit}
          >
            {loading && <Loader2 className="animate-spin" size={14} />}
            保存新密码
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * 后台登录页 —— 与用户端登录页共用同一套视觉语言：
 * 纯白底 + 静态散景光斑、无卡片边框、内容垂直居中。
 * 区别只在文案与「仅限管理员」的约束说明。
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";

import { AuthShell } from "@/components/auth/auth-atmosphere";
import { loginAdmin } from "@/api/auth";

const fieldClass =
  "w-full h-11 rounded-lg border border-neutral-200 bg-white px-3 text-[14px] text-neutral-900 placeholder:text-neutral-300 focus:outline-none focus:border-neutral-900 transition-colors";

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account || !password || loading) return;
    setLoading(true);
    try {
      await loginAdmin(account.trim(), password);
      navigate("/", { replace: true });
    } catch {
      // http.ts / loginAdmin 已提示具体原因
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <div className="mb-6 flex items-center gap-2 text-[13px] text-neutral-500">
        <ShieldCheck className="text-neutral-400" size={15} />
        <span>管理后台</span>
      </div>

      <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-neutral-900">
        管理员登录
      </h1>
      <p className="mt-2 text-[13px] leading-relaxed text-[#5f5f68]">
        仅限管理员账号。普通用户请在用户端登录。
      </p>

      <form className="mt-7 space-y-4" onSubmit={submit}>
        <div>
          <label
            className="mb-1.5 block text-[13px] font-normal text-neutral-700"
            htmlFor="admin-account"
          >
            账号<span className="ml-0.5 text-red-400">*</span>
          </label>
          <input
            autoComplete="username"
            className={fieldClass}
            id="admin-account"
            placeholder="管理员账号"
            value={account}
            onChange={(e) => setAccount(e.target.value)}
          />
        </div>

        <div>
          <label
            className="mb-1.5 block text-[13px] font-normal text-neutral-700"
            htmlFor="admin-password"
          >
            密码<span className="ml-0.5 text-red-400">*</span>
          </label>
          <div className="relative">
            <input
              autoComplete="current-password"
              className={fieldClass}
              id="admin-password"
              placeholder="输入密码"
              type={showPwd ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-neutral-400 hover:text-neutral-700 transition-colors"
              type="button"
              onClick={() => setShowPwd((v) => !v)}
            >
              {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        <button
          className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-neutral-900 text-[14px] font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-40"
          disabled={!account || !password || loading}
          type="submit"
        >
          {loading && <Loader2 className="animate-spin" size={14} />}
          登录后台
        </button>
      </form>

      <p className="mt-6 text-[11px] leading-relaxed text-neutral-400">
        后台与用户端会话相互独立，同一账号可以同时在两端登录，两端互不影响。
      </p>
    </AuthShell>
  );
}

/**
 * RedeemAdminInvitePage —— C 端管理员邀请码兑换
 *
 * 场景：超级管理员生成邀请码后发给某人，对方登录后在「我的」页进入本页，
 * 粘贴邀请码即可升级为管理员（后端校验一次性/有效期/作废状态）。
 * 成功后刷新本地角色缓存，无需重新登录即可看到后台入口。
 */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, KeyRound, Loader2, ShieldCheck } from "lucide-react";

import { redeemAdminInvite } from "@/api/admin";
import { useAuthStore } from "@/store/auth";
import { toast } from "@/components/toast";

export default function RedeemAdminInvitePage() {
  const navigate = useNavigate();
  const role = useAuthStore((s) => s.user?.role);
  const updateUser = useAuthStore((s) => s.updateUser);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const isAdmin = role === "admin";

  // 本地角色若已是管理员，直接展示已激活状态
  useEffect(() => {
    if (isAdmin) setDone(true);
  }, [isAdmin]);

  const submit = async () => {
    if (!code.trim() || loading) return;
    setLoading(true);
    try {
      const res = await redeemAdminInvite(code.trim());

      updateUser({ role: res.role as "admin" });
      setDone(true);
      toast("已升级为管理员", "success");
    } catch {
      // http.ts 已 toast 具体原因（无效/已使用/已过期/已作废）
    } finally {
      setLoading(false);
    }
  };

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
          <KeyRound className="text-neutral-400" size={16} />
          <h1 className="text-base font-semibold text-neutral-900">
            管理员邀请码
          </h1>
        </div>
        <p className="text-xs text-neutral-400 mb-6">
          输入超级管理员发给你的邀请码，即可升级为管理员并进入后台。
        </p>

        {done ? (
          <div className="bg-white rounded-2xl border border-neutral-100 p-6 text-center">
            <ShieldCheck className="mx-auto text-emerald-500" size={28} />
            <p className="mt-3 text-sm font-medium text-neutral-900">
              你已经是管理员
            </p>
            <p className="mt-1 text-xs text-neutral-400">
              可以在「我的」页进入管理后台
            </p>
            <button
              className="mt-4 px-4 py-1.5 rounded-lg text-xs text-white bg-neutral-900 hover:bg-neutral-800"
              onClick={() => navigate("/admin")}
            >
              进入后台
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-neutral-100 p-5">
            <label
              className="block text-xs font-medium text-neutral-600 mb-2"
              htmlFor="invite-code"
            >
              邀请码
            </label>
            <input
              className="w-full h-11 px-3 rounded-xl border border-neutral-200 bg-white font-mono text-sm tracking-wider text-neutral-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-neutral-300 focus:outline-none focus:border-neutral-900 uppercase"
              id="invite-code"
              placeholder="XXXX-XXXX-XXXX-XXXX"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
            />
            <p className="mt-2 text-[10px] text-neutral-400">
              不区分大小写，可带连字符；每个邀请码只能使用一次。
            </p>
            <button
              className="mt-4 w-full h-11 rounded-xl text-sm font-medium text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 flex items-center justify-center gap-2"
              disabled={!code.trim() || loading}
              onClick={submit}
            >
              {loading && <Loader2 className="animate-spin" size={14} />}
              兑换并成为管理员
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

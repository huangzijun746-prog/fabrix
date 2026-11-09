import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Input } from "@heroui/input";
import { Button } from "@heroui/button";
import { Eye, EyeOff } from "lucide-react";

import { register, getMe } from "@/api/auth";
import { useAuthStore } from "@/store/auth";
import { toast } from "@/components/toast";

/**
 * 与登录表单共用同一套输入框语言。
 *
 * 标签一律用 `outside-top`：`outside` 的标签是绝对定位、靠自身高度上移，
 * base 只预留固定留白，标签略高就会向上溢出压到上方元素（登录页的切换器
 * 就是这么被压的）。`outside-top` 的标签参与正常流，不会被顶出去。
 */
const inputStyles = {
  label: "text-[13px] font-normal text-neutral-700",
  inputWrapper:
    "bg-white border border-neutral-200 rounded-lg h-11 shadow-none data-[hover=true]:border-neutral-300 group-data-[focus=true]:border-neutral-900",
  input: "text-[14px] text-neutral-900 placeholder:text-neutral-300",
};

export default function RegisterForm() {
  const [form, setForm] = useState({ account: "", password: "", confirm: "" });
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const setAuth = useAuthStore((s) => s.setAuth);
  const navigate = useNavigate();

  const update = (field: "account" | "password" | "confirm", value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[a-zA-Z0-9_]{3,50}$/.test(form.account)) {
      toast("账号需 3-50 位字母、数字或下划线", "warn");

      return;
    }
    if (form.password.length < 6) {
      toast("密码至少 6 个字符", "warn");

      return;
    }
    if (form.password !== form.confirm) {
      toast("两次输入的密码不一致", "warn");

      return;
    }
    setLoading(true);
    try {
      const res = await register({
        account: form.account,
        password: form.password,
      });

      useAuthStore.setState({
        token: res.token.accessToken,
        refreshToken: res.token.refreshToken,
      });
      const profile = await getMe();

      setAuth(res.token, {
        id: profile.id,
        phone: profile.phone,
        nickname: profile.nickname,
        avatar: profile.avatar,
        role: profile.role,
        height: profile.height,
        weight: profile.weight,
        bust: profile.bust,
        waist: profile.waist,
        hip: profile.hip,
      });
      toast("注册成功，正在进入", "success");
      navigate("/feed");
    } catch {
      /* 错误已由 http 统一提示 */
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
      <Input
        isRequired
        autoComplete="username"
        classNames={inputStyles}
        label="账号"
        labelPlacement="outside-top"
        placeholder="3-50 位字母、数字或下划线"
        radius="sm"
        value={form.account}
        variant="bordered"
        onValueChange={(v) => update("account", v)}
      />
      <Input
        isRequired
        autoComplete="new-password"
        classNames={inputStyles}
        endContent={
          <button
            aria-label={showPwd ? "隐藏密码" : "显示密码"}
            className="-mr-1 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-500 outline-none transition-colors hover:text-neutral-900 focus-visible:ring-2 focus-visible:ring-neutral-300"
            type="button"
            onClick={() => setShowPwd((s) => !s)}
            onMouseDown={(e) => e.preventDefault()}
          >
            {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        }
        label="密码"
        labelPlacement="outside-top"
        placeholder="至少 6 个字符"
        radius="sm"
        type={showPwd ? "text" : "password"}
        value={form.password}
        variant="bordered"
        onValueChange={(v) => update("password", v)}
      />
      <Input
        isRequired
        autoComplete="new-password"
        classNames={inputStyles}
        endContent={
          <button
            aria-label={showConfirm ? "隐藏确认密码" : "显示确认密码"}
            className="-mr-1 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-500 outline-none transition-colors hover:text-neutral-900 focus-visible:ring-2 focus-visible:ring-neutral-300"
            type="button"
            onClick={() => setShowConfirm((s) => !s)}
            onMouseDown={(e) => e.preventDefault()}
          >
            {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        }
        label="确认密码"
        labelPlacement="outside-top"
        placeholder="请再次输入密码"
        radius="sm"
        type={showConfirm ? "text" : "password"}
        value={form.confirm}
        variant="bordered"
        onValueChange={(v) => update("confirm", v)}
      />
      <Button
        className="mt-1 h-11 w-full bg-neutral-900 text-[14px] font-medium text-white"
        isLoading={loading}
        radius="sm"
        type="submit"
      >
        创建账号
      </Button>
      <p className="text-center text-[13px] text-[#5f5f68]">
        已有账号？
        <Link className="ml-1 font-medium text-neutral-900" to="/login">
          去登录
        </Link>
      </p>
    </form>
  );
}

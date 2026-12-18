import { useState, useCallback, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Input } from "@heroui/input";
import { Button } from "@heroui/button";
import { Eye, EyeOff } from "lucide-react";

import { AuthShell } from "@/components/auth/auth-atmosphere";
import { sendVirtualCode, resetPasswordByPhone } from "@/api/auth";
import { toast } from "@/components/toast";

const inputStyles = {
  label: "text-[13px] font-normal text-neutral-700",
  inputWrapper:
    "bg-white border border-neutral-200 rounded-lg h-11 shadow-none data-[hover=true]:border-neutral-300 group-data-[focus=true]:border-neutral-900",
  input: "text-[14px] text-neutral-900 placeholder:text-neutral-300",
};

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    phone: "",
    code: "",
    newPassword: "",
    confirm: "",
  });
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [codeSending, setCodeSending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [virtualCode, setVirtualCode] = useState("");
  const [loading, setLoading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const update = (
    field: "phone" | "code" | "newPassword" | "confirm",
    value: string
  ) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleSendCode = useCallback(async () => {
    if (!/^1[3-9]\d{9}$/.test(form.phone)) {
      toast("请输入正确的手机号码", "warn");

      return;
    }
    if (countdown > 0) return;
    setCodeSending(true);
    try {
      const generated = String(Math.floor(100000 + Math.random() * 900000));

      await sendVirtualCode({
        phone: form.phone,
        code: generated,
        type: "reset",
      });
      setVirtualCode(generated);
      setCountdown(60);
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setCountdown((c) => {
          if (c <= 1) {
            if (timerRef.current) {
              clearInterval(timerRef.current);
              timerRef.current = null;
            }

            return 0;
          }

          return c - 1;
        });
      }, 1000);
    } catch {
      /* 错误已由 http 统一提示 */
    } finally {
      setCodeSending(false);
    }
  }, [form.phone, countdown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^1[3-9]\d{9}$/.test(form.phone)) {
      toast("请输入正确的手机号码", "warn");

      return;
    }
    if (!/^\d{6}$/.test(form.code)) {
      toast("请输入 6 位数字验证码", "warn");

      return;
    }
    if (form.newPassword.length < 6) {
      toast("新密码至少 6 个字符", "warn");

      return;
    }
    if (form.newPassword !== form.confirm) {
      toast("两次输入的新密码不一致", "warn");

      return;
    }
    setLoading(true);
    try {
      await resetPasswordByPhone({
        phone: form.phone,
        code: form.code,
        newPassword: form.newPassword,
      });
      toast("密码已重置，请使用新密码登录", "success");
      navigate(`/login?mode=password&account=${encodeURIComponent(form.phone)}`);
    } catch {
      /* 错误已由 http 统一提示 */
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <h1 className="text-[28px] font-semibold leading-tight text-neutral-900 tracking-tight">
        找回密码
      </h1>
      <p className="mt-2 text-[13px] leading-relaxed text-[#5f5f68]">
        通过已绑定的手机号码验证身份并重置登录密码。
      </p>

      <form className="mt-7 space-y-4" noValidate onSubmit={handleSubmit}>
        <Input
          isRequired
          autoComplete="tel"
          classNames={inputStyles}
          inputMode="numeric"
          label="手机号码"
          labelPlacement="outside-top"
          maxLength={11}
          placeholder="请输入已绑定的手机号码"
          radius="sm"
          type="tel"
          value={form.phone}
          variant="bordered"
          onValueChange={(v) => update("phone", v)}
        />
        <div className="flex items-end gap-2.5">
          <Input
            isRequired
            autoComplete="one-time-code"
            classNames={inputStyles}
            inputMode="numeric"
            label="验证码"
            labelPlacement="outside-top"
            maxLength={6}
            placeholder="6 位数字"
            radius="sm"
            value={form.code}
            variant="bordered"
            onValueChange={(v) => update("code", v)}
          />
          <Button
            className="h-11 shrink-0 border-neutral-200 px-4 text-[13px] text-[#5f5f68]"
            isDisabled={countdown > 0}
            isLoading={codeSending}
            radius="sm"
            type="button"
            variant="bordered"
            onPress={handleSendCode}
          >
            {countdown > 0 ? `${countdown}s 后重发` : "获取验证码"}
          </Button>
        </div>
        {virtualCode && (
          <button
            className="w-full rounded-lg border border-dashed border-neutral-200 bg-neutral-50 px-3 py-2.5 text-left text-xs text-[#5f5f68] transition-colors hover:bg-neutral-100"
            type="button"
            onClick={() => update("code", virtualCode)}
          >
            演示验证码（点击填入）
            <span className="ml-2 font-mono font-semibold tracking-widest text-neutral-900">
              {virtualCode}
            </span>
          </button>
        )}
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
          label="新密码"
          labelPlacement="outside-top"
          placeholder="至少 6 个字符"
          radius="sm"
          type={showPwd ? "text" : "password"}
          value={form.newPassword}
          variant="bordered"
          onValueChange={(v) => update("newPassword", v)}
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
          label="确认新密码"
          labelPlacement="outside-top"
          placeholder="请再次输入新密码"
          radius="sm"
          type={showConfirm ? "text" : "password"}
          value={form.confirm}
          variant="bordered"
          onValueChange={(v) => update("confirm", v)}
        />

        <Button
          className="mt-2 h-11 w-full bg-neutral-900 text-[14px] font-medium text-white"
          isLoading={loading}
          radius="sm"
          type="submit"
        >
          重置密码
        </Button>

        <p className="text-[11.5px] leading-relaxed text-neutral-400 text-center">
          未绑定手机号码的历史账号，请联系平台管理员协助重置。
        </p>

        <p className="pt-1 text-center text-[13px] text-[#5f5f68]">
          记起密码了？
          <Link
            className="ml-1 font-medium text-neutral-900"
            to="/login?mode=password"
          >
            返回登录
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

import { useState, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Input } from "@heroui/input";
import { Button } from "@heroui/button";
import { Eye, EyeOff } from "lucide-react";

import {
  sendVirtualCode,
  login,
  loginWithPassword,
  getMe,
  type AuthResponse,
} from "@/api/auth";
import { useAuthStore } from "@/store/auth";
import { toast } from "@/components/toast";

type Mode = "code" | "password";

/**
 * 输入框：标签在框外上方、淡描边、留白宽松，去掉 HeroUI 默认的填充与阴影。
 *
 * 用 `outside-top` 而不是 `outside`：`outside` 的标签是绝对定位，靠
 * `-translate-y-[calc(100% + font-size-small/2 + 20px)]` 相对自身高度上移，
 * 而 base 只预留 `font-size-small + 10px` 的固定留白，标签略高就会向上溢出，
 * 压到上方元素（例如登录方式切换器）。`outside-top` 的标签是 `relative`、
 * 参与正常文档流，不会被自身高度顶出去。
 */
const inputStyles = {
  label: "text-[13px] font-normal text-neutral-700",
  inputWrapper:
    "bg-white border border-neutral-200 rounded-lg h-11 shadow-none data-[hover=true]:border-neutral-300 group-data-[focus=true]:border-neutral-900",
  input: "text-[14px] text-neutral-900 placeholder:text-neutral-300",
};

export default function LoginForm() {
  const [mode, setMode] = useState<Mode>("code");
  const [codeForm, setCodeForm] = useState({ phone: "", code: "" });
  const [pwdForm, setPwdForm] = useState({ account: "", password: "" });
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [codeSending, setCodeSending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [virtualCode, setVirtualCode] = useState("");
  const setAuth = useAuthStore((s) => s.setAuth);
  const navigate = useNavigate();

  const completeAuth = async (res: AuthResponse) => {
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
    navigate("/feed");
  };

  const handleSendCode = useCallback(async () => {
    if (!/^1[3-9]\d{9}$/.test(codeForm.phone)) {
      toast("请输入正确的手机号码", "warn");

      return;
    }
    if (countdown > 0) return;
    setCodeSending(true);
    try {
      // 虚拟验证码：前端生成并显示，不发送真实短信
      const generated = String(Math.floor(100000 + Math.random() * 900000));

      await sendVirtualCode({ phone: codeForm.phone, code: generated });
      setVirtualCode(generated);
      setCountdown(60);
      const timer = setInterval(() => {
        setCountdown((c) => {
          if (c <= 1) {
            clearInterval(timer);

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
  }, [codeForm.phone, countdown]);

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await login({ phone: codeForm.phone, code: codeForm.code });

      await completeAuth(res);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwdForm.account || !pwdForm.password) {
      toast("请输入账号和密码", "warn");

      return;
    }
    setLoading(true);
    try {
      const res = await loginWithPassword(pwdForm);

      await completeAuth(res);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-7">
      {/* 登录方式切换：浅灰底 + 白色滑块 */}
      <div className="relative flex rounded-xl bg-neutral-100 p-1 mb-6">
        <span
          aria-hidden="true"
          className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-[10px] bg-white shadow-sm transition-transform duration-300 ease-out"
          style={{
            transform:
              mode === "code"
                ? "translateX(0)"
                : "translateX(calc(100% + 8px))",
          }}
        />
        {(
          [
            { key: "code", label: "验证码登录" },
            { key: "password", label: "密码登录" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            className={`relative z-10 flex-1 py-2 text-[13.5px] font-medium rounded-[10px] transition-colors ${
              mode === tab.key
                ? "text-neutral-900"
                : "text-[#5f5f68] hover:text-neutral-900"
            }`}
            type="button"
            onClick={() => {
              // 切换登录方式时收起已显示的密码，避免明文状态被带到下一次
              if (tab.key !== mode) setShowPwd(false);
              setMode(tab.key);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {mode === "code" ? (
        <form className="space-y-5" onSubmit={handleCodeSubmit}>
          <Input
            isRequired
            autoComplete="tel"
            classNames={inputStyles}
            inputMode="numeric"
            label="手机号码"
            labelPlacement="outside-top"
            placeholder="请输入手机号码"
            radius="sm"
            type="tel"
            value={codeForm.phone}
            variant="bordered"
            onValueChange={(v) =>
              setCodeForm((prev) => ({ ...prev, phone: v }))
            }
          />
          <div className="flex items-end gap-2.5">
            <Input
              autoComplete="one-time-code"
              classNames={inputStyles}
              inputMode="numeric"
              label="验证码"
              labelPlacement="outside-top"
              placeholder="6 位数字"
              radius="sm"
              value={codeForm.code}
              variant="bordered"
              onValueChange={(v) =>
                setCodeForm((prev) => ({ ...prev, code: v }))
              }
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
              onClick={() =>
                setCodeForm((prev) => ({ ...prev, code: virtualCode }))
              }
            >
              验证码
              <span className="ml-2 font-mono font-semibold tracking-widest text-neutral-900">
                {virtualCode}
              </span>
            </button>
          )}
          <Button
            className="mt-1 h-11 w-full bg-neutral-900 text-[14px] font-medium text-white"
            isLoading={loading}
            radius="sm"
            type="submit"
          >
            登录
          </Button>
        </form>
      ) : (
        <form className="space-y-5" onSubmit={handlePasswordSubmit}>
          <Input
            isRequired
            autoComplete="username"
            classNames={inputStyles}
            label="账号"
            labelPlacement="outside-top"
            placeholder="请输入账号"
            radius="sm"
            value={pwdForm.account}
            variant="bordered"
            onValueChange={(v) =>
              setPwdForm((prev) => ({ ...prev, account: v }))
            }
          />
          <Input
            isRequired
            autoComplete="current-password"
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
            placeholder="请输入密码"
            radius="sm"
            type={showPwd ? "text" : "password"}
            value={pwdForm.password}
            variant="bordered"
            onValueChange={(v) =>
              setPwdForm((prev) => ({ ...prev, password: v }))
            }
          />
          <Button
            className="mt-1 h-11 w-full bg-neutral-900 text-[14px] font-medium text-white"
            isLoading={loading}
            radius="sm"
            type="submit"
          >
            登录
          </Button>
        </form>
      )}

      <p className="mt-6 text-center text-[13px] text-[#5f5f68]">
        还没有账号？
        <Link className="ml-1 font-medium text-neutral-900" to="/register">
          立即注册
        </Link>
      </p>
    </div>
  );
}

import LoginForm from "@/components/auth/login-form";
import { AuthShell } from "@/components/auth/auth-atmosphere";

export default function LoginPage() {
  return (
    <AuthShell>
      <h1 className="text-[28px] font-semibold leading-tight text-neutral-900 tracking-tight">
        欢迎回来
      </h1>
      <p className="mt-2 text-[13px] leading-relaxed text-[#5f5f68]">
        登录后即可管理你的衣橱，让 AI 为你搭配今天的造型。
      </p>

      <LoginForm />
    </AuthShell>
  );
}

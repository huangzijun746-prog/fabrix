import RegisterForm from "@/components/auth/register-form";
import { AuthShell } from "@/components/auth/auth-atmosphere";

export default function RegisterPage() {
  return (
    <AuthShell>
      <h1 className="text-[28px] font-semibold leading-tight text-neutral-900 tracking-tight">
        创建账号
      </h1>
      <p className="mt-2 text-[13px] leading-relaxed text-[#5f5f68]">
        注册后，录入第一件衣物，开始你的智能衣橱。
      </p>

      <RegisterForm />
    </AuthShell>
  );
}

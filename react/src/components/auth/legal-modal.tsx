import { useEffect } from "react";
import { X } from "lucide-react";

export type LegalDocType = "terms" | "privacy";

interface LegalModalProps {
  doc: LegalDocType | null;
  onClose: () => void;
}

const DOCS: Record<
  LegalDocType,
  { title: string; updatedAt: string; sections: { heading: string; body: string }[] }
> = {
  terms: {
    title: "用户服务协议",
    updatedAt: "2026 年修订版",
    sections: [
      {
        heading: "1. 服务范围",
        body: "「衣见倾心」为您提供数字衣橱管理、AI 视觉识图、AI 智能穿搭推荐与点评、AI 穿搭生图及时尚社区内容分享等服务。",
      },
      {
        heading: "2. 账号注册与安全",
        body: "您应使用真实、合法的信息注册并妥善保管账号与密码。建议绑定本人手机号码，以便使用验证码快捷登录及密码找回功能。",
      },
      {
        heading: "3. 社区内容规范",
        body: "您在时尚社区发布的穿搭图文、评论应遵守法律法规及公序良俗，不得发布侵权、低俗、虚假营销或骚扰他人的内容。平台有权对违规内容进行隐藏、下架或账号限制处理。",
      },
      {
        heading: "4. AI 生成内容说明",
        body: "平台提供的 AI 穿搭推荐、点评评分、文案润色及生图结果基于算法模型生成，仅供日常穿搭参考，不构成任何专业形象或消费承诺。",
      },
    ],
  },
  privacy: {
    title: "隐私政策",
    updatedAt: "2026 年修订版",
    sections: [
      {
        heading: "1. 我们收集的信息",
        body: "为提供核心功能，我们会在您主动操作时处理以下数据：账号与绑定手机号（用于身份认证与找回密码）、您上传的衣物与穿搭照片（用于数字衣橱存储及 AI 识图/点评）、选填的身高体重与三围数据（用于个性化合身度搭配）以及定位/城市信息（仅用于获取实时天气上下文）。",
      },
      {
        heading: "2. 信息存储与保护",
        body: "您的登录凭证采用加盐哈希（scrypt）与加密令牌机制存储，图片资源托管于受控对象存储服务。除法律法规要求或完成您发起的 AI 推理请求外，我们不会向无关第三方出售或共享您的个人信息。",
      },
      {
        heading: "3. 您的权利",
        body: "您可以随时在「我的衣橱」「我的帖子」和「个人中心」中编辑、隐藏或删除已上传的衣物、身材数据及社区动态。",
      },
    ],
  },
};

export default function LegalModal({ doc, onClose }: LegalModalProps) {
  useEffect(() => {
    if (!doc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [doc, onClose]);

  if (!doc) return null;

  const current = DOCS[doc];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white border border-neutral-100 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
          <div>
            <h2 id="legal-modal-title" className="text-sm font-semibold text-neutral-900">
              衣见倾心{current.title}
            </h2>
            <p className="text-[11px] text-neutral-400 mt-0.5">{current.updatedAt}</p>
          </div>
          <button
            type="button"
            aria-label="关闭"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900 transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        <div className="px-5 py-4 overflow-y-auto space-y-4 text-xs leading-relaxed text-neutral-600">
          {current.sections.map((sec) => (
            <div key={sec.heading}>
              <h3 className="font-semibold text-neutral-900 mb-1">{sec.heading}</h3>
              <p>{sec.body}</p>
            </div>
          ))}
        </div>

        <div className="px-5 py-3.5 border-t border-neutral-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-800 transition-colors"
          >
            我已了解
          </button>
        </div>
      </div>
    </div>
  );
}

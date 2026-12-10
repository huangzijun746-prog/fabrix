import { useState } from "react";
import { Loader2, Search } from "lucide-react";

import { toast } from "@/components/toast";

/** 后台通用 UI 小组件：页面标题、卡片、搜索框、空状态、确认弹窗、分页 */

export function PageHeader({ title, desc }: { title: string; desc?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-lg font-semibold text-neutral-900">{title}</h1>
      {desc && <p className="mt-1 text-xs text-neutral-400">{desc}</p>}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-white rounded-2xl border border-neutral-100 ${className}`}
      style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}
    >
      {children}
    </div>
  );
}

/** 带防抖的搜索输入，onSearch 在停止输入 400ms 后触发 */
export function SearchInput({
  value,
  onChange,
  placeholder = "搜索",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative w-full max-w-xs">
      <Search
        className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-300"
        size={14}
      />
      <input
        className="w-full h-9 pl-8 pr-3 rounded-lg border border-neutral-200 bg-white text-sm text-neutral-900 placeholder:text-neutral-300 focus:outline-none focus:border-neutral-900"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function EmptyState({ text = "暂无数据" }: { text?: string }) {
  return (
    <div className="py-16 text-center text-sm text-neutral-300">{text}</div>
  );
}

export function Loading() {
  return (
    <div className="flex items-center justify-center py-16">
      <Loader2 className="w-6 h-6 animate-spin text-neutral-300" />
    </div>
  );
}

export function Pagination({
  page,
  hasMore,
  total,
  onChange,
}: {
  page: number;
  hasMore: boolean;
  total: number;
  onChange: (p: number) => void;
}) {
  return (
    <div className="flex items-center justify-between mt-4 text-xs text-neutral-400">
      <span>共 {total} 条</span>
      <div className="flex items-center gap-2">
        <button
          className="px-3 py-1.5 rounded-lg bg-neutral-100 text-neutral-600 hover:bg-neutral-200 disabled:opacity-40"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          上一页
        </button>
        <span className="tabular-nums">第 {page} 页</span>
        <button
          className="px-3 py-1.5 rounded-lg bg-neutral-100 text-neutral-600 hover:bg-neutral-200 disabled:opacity-40"
          disabled={!hasMore}
          onClick={() => onChange(page + 1)}
        >
          下一页
        </button>
      </div>
    </div>
  );
}

/** 危险操作确认弹窗（替代 window.confirm，保持后台视觉一致） */
export function ConfirmDialog({
  open,
  title,
  desc,
  confirmText = "确定",
  danger = true,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  desc?: string;
  confirmText?: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [loading, setLoading] = useState(false);

  if (!open) return null;
  const handle = async () => {
    setLoading(true);
    try {
      await Promise.resolve(onConfirm());
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/30"
        role="presentation"
        onClick={onCancel}
      />
      <div className="relative w-full max-w-sm bg-white rounded-2xl p-5 shadow-xl">
        <h3 className="text-sm font-semibold text-neutral-900">{title}</h3>
        {desc && (
          <p className="mt-2 text-xs text-neutral-500 leading-relaxed">
            {desc}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            className="px-3 py-1.5 rounded-lg text-xs text-neutral-500 bg-neutral-100 hover:bg-neutral-200"
            onClick={onCancel}
          >
            取消
          </button>
          <button
            className={`px-3 py-1.5 rounded-lg text-xs text-white flex items-center gap-1.5 ${
              danger
                ? "bg-red-500 hover:bg-red-600"
                : "bg-neutral-900 hover:bg-neutral-800"
            } disabled:opacity-50`}
            disabled={loading}
            onClick={handle}
          >
            {loading && <Loader2 className="animate-spin" size={12} />}
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

/** 统一的后台请求错误提示（http.ts 已经会 toast，这里用于静默场景的补充） */
export function errorToast(e: unknown, fallback = "操作失败") {
  const msg = e instanceof Error && e.message ? e.message : fallback;

  toast(msg, "error");
}

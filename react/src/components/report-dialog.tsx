/**
 * ReportDialog —— C 端举报弹窗
 *
 * 统一入口：帖子详情、评论、用户主页都调用它，提交到
 * POST /v1/users/{targetId}/report，由后台「举报处理」跟进。
 */
import { useState } from "react";
import { Loader2, ShieldAlert } from "lucide-react";

import { submitReport } from "@/api/admin";
import { toast } from "@/components/toast";

const REASONS = [
  "广告或垃圾信息",
  "色情低俗",
  "违法违规",
  "人身攻击 / 辱骂",
  "冒充他人",
  "侵犯隐私",
  "其他",
];

interface Props {
  open: boolean;
  targetId: string;
  targetType: "feed" | "comment" | "user";
  targetName?: string;
  onClose: () => void;
}

export default function ReportDialog({
  open,
  targetId,
  targetType,
  targetName,
  onClose,
}: Props) {
  const [reason, setReason] = useState(REASONS[0]);
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const submit = async () => {
    setLoading(true);
    try {
      await submitReport(targetId, {
        targetType,
        reason,
        description: description.trim() || undefined,
      });
      toast("举报已提交，我们会尽快处理", "success");
      onClose();
      setDescription("");
      setReason(REASONS[0]);
    } catch {
      // http.ts 已提示
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end lg:items-center justify-center">
      <div
        className="absolute inset-0 bg-black/30"
        role="presentation"
        onClick={onClose}
      />
      <div className="relative w-full lg:max-w-md bg-white rounded-t-2xl lg:rounded-2xl p-5 shadow-xl">
        <div className="flex items-center gap-2">
          <ShieldAlert className="text-neutral-400" size={16} />
          <h3 className="text-sm font-semibold text-neutral-900">
            举报{targetName ? `「${targetName}」` : "内容"}
          </h3>
        </div>
        <p className="mt-1 text-[11px] text-neutral-400">
          举报会提交给管理员人工审核，恶意举报可能导致账号被处理。
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {REASONS.map((r) => (
            <button
              key={r}
              className={`px-2.5 py-1.5 rounded-full text-[11px] transition-colors ${
                reason === r
                  ? "bg-neutral-900 text-white"
                  : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"
              }`}
              onClick={() => setReason(r)}
            >
              {r}
            </button>
          ))}
        </div>

        <textarea
          className="mt-3 w-full min-h-[72px] px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-900 placeholder:text-neutral-300 focus:outline-none focus:border-neutral-900 resize-none"
          maxLength={1000}
          placeholder="补充说明（选填）"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="mt-4 flex justify-end gap-2">
          <button
            className="px-4 py-2 rounded-lg text-xs text-neutral-500 bg-neutral-100 hover:bg-neutral-200"
            onClick={onClose}
          >
            取消
          </button>
          <button
            className="px-4 py-2 rounded-lg text-xs text-white bg-red-500 hover:bg-red-600 disabled:opacity-50 flex items-center gap-1.5"
            disabled={loading}
            onClick={submit}
          >
            {loading && <Loader2 className="animate-spin" size={12} />}
            提交举报
          </button>
        </div>
      </div>
    </div>
  );
}

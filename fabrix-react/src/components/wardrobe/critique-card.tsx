/**
 * CritiqueCard — AI 穿搭点评卡片
 * 「自己搭」与「今日实拍」两个入口共用，保证同一套搭配的呈现口径一致
 */
import { Sparkles, ThumbsUp, AlertCircle, MapPin } from "lucide-react";
import type { OutfitCritique } from "@/api/wardrobe";

/** 分数 → 色调，让高低分一眼能分辨 */
function scoreTone(score: number): { ring: string; text: string; label: string } {
  if (score >= 90) return { ring: "text-emerald-500", text: "text-emerald-600", label: "出色" };
  if (score >= 75) return { ring: "text-sky-500", text: "text-sky-600", label: "不错" };
  if (score >= 60) return { ring: "text-amber-500", text: "text-amber-600", label: "尚可" };
  return { ring: "text-rose-500", text: "text-rose-600", label: "待调整" };
}

export function CritiqueCard({ critique }: { critique: OutfitCritique }) {
  const tone = scoreTone(critique.score);

  return (
    <div className="animate-critique-in bg-white rounded-2xl border border-neutral-100 p-4 space-y-3" style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
      {/* 分数 + 总评 */}
      <div className="flex items-center gap-3">
        <div className="relative w-14 h-14 shrink-0">
          <svg viewBox="0 0 36 36" className="w-14 h-14 -rotate-90">
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="3" className="text-neutral-100" />
            <circle
              cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="3"
              strokeLinecap="round"
              className={tone.ring}
              strokeDasharray={`${(critique.score / 100) * 99.9} 99.9`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-lg font-semibold leading-none ${tone.text}`}>{critique.score}</span>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Sparkles size={12} className="text-neutral-400" />
            <span className="text-[10px] text-neutral-400 tracking-wide">AI 穿搭点评</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full bg-neutral-100 ${tone.text}`}>{tone.label}</span>
          </div>
          <p className="text-sm font-medium text-neutral-900 mt-1 leading-snug">{critique.verdict}</p>
        </div>
      </div>

      {/* 亮点 */}
      {critique.highlights.length > 0 && (
        <ul className="space-y-1">
          {critique.highlights.map((h, i) => (
            <li key={i} className="flex items-start gap-1.5 text-[11px] text-neutral-600 leading-relaxed">
              <ThumbsUp size={11} className="text-emerald-500 mt-0.5 shrink-0" />
              <span>{h}</span>
            </li>
          ))}
        </ul>
      )}

      {/* 可改进 */}
      {critique.issues.length > 0 && (
        <ul className="space-y-1">
          {critique.issues.map((t, i) => (
            <li key={i} className="flex items-start gap-1.5 text-[11px] text-neutral-600 leading-relaxed">
              <AlertCircle size={11} className="text-amber-500 mt-0.5 shrink-0" />
              <span>{t}</span>
            </li>
          ))}
        </ul>
      )}

      {/* 场合 + 建议 */}
      <div className="pt-2 border-t border-neutral-100 space-y-1.5">
        {critique.occasion && (
          <div className="flex items-center gap-1.5 text-[11px] text-neutral-500">
            <MapPin size={11} className="shrink-0" />
            <span>适合场合：{critique.occasion}</span>
          </div>
        )}
        {critique.advice && (
          <p className="text-[11px] text-neutral-600 leading-relaxed">
            <span className="text-neutral-400">建议 · </span>
            {critique.advice}
          </p>
        )}
      </div>
    </div>
  );
}

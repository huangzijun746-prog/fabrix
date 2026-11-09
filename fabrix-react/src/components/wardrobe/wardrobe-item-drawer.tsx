/**
 * WardrobeItemDrawer — 衣物详情 / 编辑抽屉
 * 功能：标题/简介手动编辑、AI一键识图、风格向量滑块微调
 */
import { useState, useEffect } from "react";
import { X, Sparkles, Loader2, Plus, Trash2 } from "lucide-react";
import { updateWardrobeItem, aiRecognizeItem } from "@/api/wardrobe";
import type { WardrobeItem, StyleVector } from "@/api/types";

interface Props {
  item: WardrobeItem | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: (updated: WardrobeItem) => void;
  onDelete?: (id: string) => void;
}

const VECTOR_LABELS: { key: keyof StyleVector; left: string; right: string; label: string }[] = [
  { key: "formal", left: "休闲", right: "正式", label: "正式感" },
  { key: "minimal", left: "繁复", right: "极简", label: "极简度" },
  { key: "street", left: "优雅", right: "街头", label: "街头感" },
  { key: "classic", left: "前卫", right: "经典", label: "经典度" },
  { key: "cool", left: "暖色调", right: "冷色调", label: "色调" },
];

function VectorSlider({ label, leftLabel, rightLabel, value, onChange }: {
  label: string; leftLabel: string; rightLabel: string; value: number; onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-neutral-400">{leftLabel}</span>
        <span className="text-xs font-medium text-neutral-700">{label}</span>
        <span className="text-[10px] text-neutral-400">{rightLabel}</span>
      </div>
      <input
        type="range" min={0} max={100} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer
          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4
          [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full
          [&::-webkit-slider-thumb]:bg-neutral-900 [&::-webkit-slider-thumb]:shadow-sm
          [&::-webkit-slider-thumb]:cursor-grab"
        style={{ background: `linear-gradient(to right, #171717 ${value}%, #e5e5e5 ${value}%)` }}
      />
      <div className="flex justify-between">
        <span className="text-[9px] text-neutral-300">0</span>
        <span className="text-[10px] tabular-nums font-semibold text-neutral-500">{value}</span>
        <span className="text-[9px] text-neutral-300">100</span>
      </div>
    </div>
  );
}

export default function WardrobeItemDrawer({ item, isOpen, onClose, onUpdate, onDelete }: Props) {
  const [tab, setTab] = useState<"info" | "vector">("info");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [vector, setVector] = useState<StyleVector>({ formal: 50, minimal: 50, street: 50, classic: 50, cool: 50 });
  const [aiLoading, setAiLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (item) {
      setTitle(item.title);
      setDesc(item.desc ?? "");
      setTags([...item.tags]);
      setVector({ ...item.vector });
    } else {
      setTitle(""); setDesc(""); setTags([]);
      setVector({ formal: 50, minimal: 50, street: 50, classic: 50, cool: 50 });
    }
    setDirty(false); setTab("info"); setTagInput("");
  }, [item, isOpen]);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [isOpen]);

  const handleAI = async () => {
    if (!item) return;
    setAiLoading(true);
    try {
      const r = await aiRecognizeItem(item.image);
      setTitle(r.title); setDesc(r.desc); setTags(r.tags); setVector(r.vector);
      setDirty(true);
    } finally { setAiLoading(false); }
  };

  const handleSave = async () => {
    if (!item) return;
    setSaving(true);
    try {
      const updated = await updateWardrobeItem(item.id, { title, desc, tags, vector });
      onUpdate(updated);
      setDirty(false);
    } finally { setSaving(false); }
  };

  const addTag = () => {
    const t = tagInput.trim();
    if (t && !tags.includes(t)) { setTags([...tags, t]); setDirty(true); }
    setTagInput("");
  };
  const removeTag = (t: string) => { setTags(tags.filter((x) => x !== t)); setDirty(true); };

  if (!item) return null;

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        onClick={onClose}
      />
      <div className={`fixed z-40 bg-white flex flex-col transition-all duration-300 ease-out
        inset-x-0 bottom-0 rounded-t-3xl h-[88dvh]
        lg:inset-0 lg:h-auto lg:m-auto lg:rounded-2xl lg:w-[780px] lg:max-h-[88vh] lg:overflow-hidden
        ${isOpen
          ? "translate-y-0 lg:scale-100 lg:opacity-100"
          : "translate-y-full lg:translate-y-0 lg:scale-95 lg:opacity-0 pointer-events-none"
        }`}
      >
        {/* Mobile handle */}
        <div className="lg:hidden flex justify-center pt-3 pb-1 shrink-0">
          <div className="w-9 h-1 rounded-full bg-neutral-200" />
        </div>
        <button onClick={onClose} className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 transition-colors">
          <X size={15} />
        </button>

        <div className="flex flex-col lg:flex lg:flex-row flex-1 min-h-0">
          {/* Left: image — desktop only */}
          <div className="hidden lg:block lg:w-[300px] lg:shrink-0 p-5">
            <div className="relative rounded-2xl overflow-hidden aspect-[3/4] bg-neutral-50">
              <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
              <button
                onClick={handleAI}
                disabled={aiLoading}
                className="absolute bottom-3 inset-x-3 flex items-center justify-center gap-2 bg-black/60 hover:bg-black/80 backdrop-blur-sm text-white text-xs font-medium py-2 rounded-xl transition-colors disabled:opacity-60"
              >
                {aiLoading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                {aiLoading ? "AI 识图中…" : "AI 一键识图"}
              </button>
            </div>
            {item.brand && <p className="text-center text-[10px] text-neutral-400 mt-2">{item.brand}</p>}
            {item.aiGenerated && (
              <div className="flex items-center justify-center gap-1 mt-1">
                <Sparkles size={9} className="text-neutral-400" />
                <span className="text-[9px] text-neutral-400">AI 识图生成</span>
              </div>
            )}
          </div>

          {/* Mobile: compact image row */}
          <div className="lg:hidden flex items-center gap-3 px-5 py-3 border-b border-neutral-100 shrink-0">
            <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-neutral-100 shrink-0">
              <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-neutral-900 truncate">{item.title}</p>
              {item.brand && <p className="text-[10px] text-neutral-400">{item.brand}</p>}
            </div>
            <button
              onClick={handleAI}
              disabled={aiLoading}
              className="shrink-0 flex items-center gap-1.5 bg-neutral-900 hover:bg-neutral-700 text-white text-[11px] font-medium px-3 py-1.5 rounded-full transition-colors disabled:opacity-60"
            >
              {aiLoading ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
              {aiLoading ? "识图中…" : "AI 识图"}
            </button>
          </div>

          {/* Right: edit panel */}
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto px-5 pt-4 lg:py-5 lg:pr-6 lg:pl-2">
            {/* Tabs */}
            <div className="border-b border-neutral-100 mb-5 shrink-0">
              <div className="flex gap-5">
                {(["info", "vector"] as const).map((t) => (
                  <button key={t} onClick={() => setTab(t)}
                    className={`text-xs pb-2.5 border-b-2 transition-colors ${tab === t
                      ? "border-neutral-900 text-neutral-900 font-medium"
                      : "border-transparent text-neutral-400 hover:text-neutral-600"
                      }`}
                  >{t === "info" ? "信息编辑" : "风格向量"}</button>
                ))}
              </div>
            </div>

            {tab === "info" && (
              <div className="space-y-4 flex-1">
                <div>
                  <label className="text-xs font-medium text-neutral-500 mb-1.5 block">标题</label>
                  <input
                    value={title}
                    onChange={(e) => { setTitle(e.target.value); setDirty(true); }}
                    placeholder="给这件衣服起个名字…"
                    className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:border-neutral-400 focus:bg-white transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-neutral-500 mb-1.5 block">简介</label>
                  <textarea
                    value={desc}
                    onChange={(e) => { setDesc(e.target.value); setDirty(true); }}
                    placeholder="描述一下这件衣服的特点、适合场合…"
                    rows={3}
                    className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:border-neutral-400 focus:bg-white transition-colors resize-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-neutral-500 mb-1.5 block">风格标签</label>
                  <div className="flex flex-wrap gap-1.5 mb-2 min-h-[28px]">
                    {tags.map((t) => (
                      <span key={t} className="flex items-center gap-1 text-xs bg-neutral-100 text-neutral-700 rounded-full px-2.5 py-1">
                        {t}
                        <button onClick={() => removeTag(t)} className="text-neutral-400 hover:text-neutral-700">
                          <X size={10} />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && addTag()}
                      placeholder="输入标签后回车…"
                      className="flex-1 px-3 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-full outline-none focus:border-neutral-400 transition-colors"
                    />
                    <button onClick={addTag} className="w-7 h-7 rounded-full bg-neutral-200 hover:bg-neutral-300 flex items-center justify-center transition-colors shrink-0">
                      <Plus size={12} />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === "vector" && (
              <div className="space-y-5 flex-1">
                <p className="text-xs text-neutral-400 leading-relaxed">
                  拖动滑块微调这件衣服的风格向量，AI 将据此为你推荐更精准的搭配方案。
                </p>
                {VECTOR_LABELS.map(({ key, left, right, label }) => (
                  <VectorSlider
                    key={key}
                    label={label} leftLabel={left} rightLabel={right}
                    value={vector[key]}
                    onChange={(v) => { setVector((prev) => ({ ...prev, [key]: v })); setDirty(true); }}
                  />
                ))}
                <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-100">
                  <p className="text-[10px] text-neutral-400 mb-3 tracking-wide">风格分布预览</p>
                  <div className="space-y-2">
                    {VECTOR_LABELS.map(({ key, right }) => (
                      <div key={key} className="flex items-center gap-2">
                        <span className="text-[9px] text-neutral-400 w-12 text-right shrink-0">{right}</span>
                        <div className="flex-1 h-1.5 bg-neutral-200 rounded-full overflow-hidden">
                          <div className="h-full bg-neutral-900 rounded-full transition-all duration-300" style={{ width: `${vector[key]}%` }} />
                        </div>
                        <span className="text-[9px] tabular-nums text-neutral-400 w-6 shrink-0">{vector[key]}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="shrink-0 pt-4 pb-2 flex gap-3 mb-15">
              <button
                onClick={handleSave}
                disabled={!dirty || saving}
                className="flex-1 bg-neutral-900 text-white text-sm font-medium py-3 rounded-full hover:bg-neutral-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {saving && <Loader2 size={13} className="animate-spin" />}
                {saving ? "保存中…" : "保存更改"}
              </button>
              {onDelete && (
                <button
                  onClick={() => onDelete(item.id)}
                  className="w-12 py-3 flex items-center justify-center text-red-400 border border-red-200 rounded-full hover:bg-red-50 hover:border-red-300 transition-colors"
                >
                  <Trash2 size={14} />
                </button>
              )}
              <button onClick={onClose} className="px-5 py-3 text-sm text-neutral-600 border border-neutral-200 rounded-full hover:border-neutral-400 transition-colors">
                取消
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

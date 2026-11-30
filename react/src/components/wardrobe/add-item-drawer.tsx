import { useState, useRef, useCallback } from "react";
import { X, Upload, Loader2, Sparkles, Plus, Image as ImageIcon } from "lucide-react";
import { uploadImage } from "@/api/upload";
import { addWardrobeItem, aiRecognizeItem } from "@/api/wardrobe";
import type { WardrobeItem, WardrobeCategory, StyleVector, AIAnalysis } from "@/api/types";
import AIAnalysisCard from "./ai-analysis-card";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onAdded: (item: WardrobeItem) => void;
}

const CATEGORIES: { key: Exclude<WardrobeCategory, "all">; label: string }[] = [
  { key: "tops", label: "上装" },
  { key: "bottoms", label: "下装" },
  { key: "outerwear", label: "外套" },
  { key: "dresses", label: "连衣裙" },
  { key: "shoes", label: "鞋履" },
  { key: "accessories", label: "配饰" },
];

const DEFAULT_VECTOR: StyleVector = { formal: 50, minimal: 50, street: 50, classic: 50, cool: 50 };

export default function AddItemDrawer({ isOpen, onClose, onAdded }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);

  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState<Exclude<WardrobeCategory, "all">>("tops");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [brand, setBrand] = useState("");
  const [color, setColor] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [vector, setVector] = useState<StyleVector>({ ...DEFAULT_VECTOR });
  const [aiLoading, setAiLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysis | null>(null);

  const reset = useCallback(() => {
    setImageUrl(""); setCategory("tops"); setTitle(""); setDesc("");
    setBrand(""); setColor(""); setTags([]); setTagInput("");
    setVector({ ...DEFAULT_VECTOR }); setDragOver(false);
    setAiAnalysis(null);
  }, []);

  const handleClose = () => { reset(); onClose(); };

  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setImageUrl(url);
    } catch { /* toast handled */ }
    finally { setUploading(false); }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleAI = async () => {
    if (!imageUrl) return;
    setAiLoading(true);
    try {
      const r = await aiRecognizeItem(imageUrl);
      setTitle(r.title);
      setDesc(r.desc);
      setTags(r.tags);
      setVector(r.vector);
      if (r.category) setCategory(r.category as Exclude<WardrobeCategory, "all">);
      if (r.color) setColor(r.color);
      if (r.analysis) setAiAnalysis(r.analysis);
    } finally { setAiLoading(false); }
  };

  const addTag = () => {
    const t = tagInput.trim();
    if (t && !tags.includes(t)) setTags([...tags, t]);
    setTagInput("");
  };

  const handleSave = async () => {
    if (!imageUrl || !title.trim()) return;
    setSaving(true);
    try {
      const item = await addWardrobeItem({
        image: imageUrl,
        title: title.trim(),
        desc: desc || undefined,
        category,
        color: color || undefined,
        brand: brand || undefined,
        tags,
        vector,
        aiGenerated: !!aiAnalysis,
        aiAnalysis: aiAnalysis || undefined,
      } as any);
      onAdded(item);
      reset();
      onClose();
    } finally { setSaving(false); }
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-41 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${isOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        onClick={handleClose}
      />
      <div className={`fixed z-52 bg-white flex flex-col transition-all duration-300 ease-out
        inset-x-0 bottom-0 rounded-t-3xl h-[92dvh]
        lg:inset-0 lg:h-auto lg:m-auto lg:rounded-2xl lg:w-[680px] lg:max-h-[90vh] lg:overflow-hidden
        ${isOpen
          ? "translate-y-0 lg:scale-100 lg:opacity-100"
          : "translate-y-full lg:translate-y-0 lg:scale-95 lg:opacity-0 pointer-events-none"
        }`}
      >
        <div className="lg:hidden flex justify-center pt-3 pb-1 shrink-0">
          <div className="w-9 h-1 rounded-full bg-neutral-200" />
        </div>
        <button onClick={handleClose} className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 transition-colors">
          <X size={15} />
        </button>

        <div className="px-5 pt-4 pb-2 shrink-0 border-b border-neutral-100">
          <h2 className="text-sm font-semibold text-neutral-900">添加衣物</h2>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Upload area */}
          {!imageUrl ? (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => fileRef.current?.click()}
              className={`relative flex flex-col items-center justify-center aspect-[4/3] rounded-2xl border-2 border-dashed cursor-pointer transition-all ${dragOver
                ? "border-neutral-900 bg-neutral-50"
                : "border-neutral-200 bg-neutral-50/50 hover:border-neutral-400"
                }`}
            >
              {uploading ? (
                <>
                  <Loader2 size={28} className="text-neutral-400 animate-spin" />
                  <p className="text-xs text-neutral-400 mt-3">上传中…</p>
                </>
              ) : (
                <>
                  <div className="w-12 h-12 rounded-2xl bg-neutral-100 flex items-center justify-center mb-3">
                    <Upload size={20} className="text-neutral-400" />
                  </div>
                  <p className="text-xs font-medium text-neutral-700">点击或拖拽上传图片</p>
                  <p className="text-[10px] text-neutral-400 mt-1">支持 JPG / PNG / WebP</p>
                </>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }}
              />
            </div>
          ) : (
            <div className="relative">
              <div className="rounded-2xl overflow-hidden aspect-[4/3] bg-neutral-50">
                <img src={imageUrl} alt="preview" className="w-full h-full object-cover" />
              </div>
              <div className="absolute bottom-3 inset-x-3 flex gap-2">
                <button
                  onClick={() => { setImageUrl(""); fileRef.current?.click(); }}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-white/90 backdrop-blur-sm text-neutral-700 text-xs font-medium py-2 rounded-xl hover:bg-white transition-colors"
                >
                  <ImageIcon size={12} /> 重新上传
                </button>
                <button
                  onClick={handleAI}
                  disabled={aiLoading}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-black/70 backdrop-blur-sm text-white text-xs font-medium py-2 rounded-xl hover:bg-black/90 transition-colors disabled:opacity-60"
                >
                  {aiLoading ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                  {aiLoading ? "识别中…" : "AI 识图"}
                </button>
              </div>
            </div>
          )}

          {/* AI 分析结果 */}
          {aiAnalysis && <AIAnalysisCard analysis={aiAnalysis} />}

          {/* Category */}
          <div>
            <label className="text-xs font-medium text-neutral-500 mb-2 block">分类</label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  onClick={() => setCategory(c.key)}
                  className={`text-xs px-3.5 py-1.5 rounded-full border transition-all ${category === c.key
                    ? "bg-neutral-900 text-white border-neutral-900"
                    : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-500"
                    }`}
                >{c.label}</button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="text-xs font-medium text-neutral-500 mb-1.5 block">名称 *</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="给这件衣服起个名字…"
              className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:border-neutral-400 focus:bg-white transition-colors"
            />
          </div>

          {/* Desc */}
          <div>
            <label className="text-xs font-medium text-neutral-500 mb-1.5 block">简介</label>
            <textarea
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="描述一下特点、适合场合…"
              rows={2}
              className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:border-neutral-400 focus:bg-white transition-colors resize-none"
            />
          </div>

          {/* Brand + Color row */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-neutral-500 mb-1.5 block">品牌</label>
              <input
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="如 UNIQLO"
                className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:border-neutral-400 focus:bg-white transition-colors"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-neutral-500 mb-1.5 block">颜色</label>
              <input
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="如 黑色"
                className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:border-neutral-400 focus:bg-white transition-colors"
              />
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="text-xs font-medium text-neutral-500 mb-1.5 block">风格标签</label>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {tags.map((t) => (
                  <span key={t} className="flex items-center gap-1 text-xs bg-neutral-100 text-neutral-700 rounded-full px-2.5 py-1">
                    {t}
                    <button onClick={() => setTags(tags.filter((x) => x !== t))} className="text-neutral-400 hover:text-neutral-700">
                      <X size={10} />
                    </button>
                  </span>
                ))}
              </div>
            )}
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

        {/* Save bar */}
        <div className="shrink-0 px-5 pt-3 pb-6 border-t border-neutral-100 flex gap-3">
          <button
            onClick={handleSave}
            disabled={!imageUrl || !title.trim() || saving}
            className="flex-1 bg-neutral-900 text-white text-sm font-medium py-3 rounded-full hover:bg-neutral-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {saving && <Loader2 size={13} className="animate-spin" />}
            {saving ? "保存中…" : "添加到衣橱"}
          </button>
          <button onClick={handleClose} className="px-5 py-3 text-sm text-neutral-600 border border-neutral-200 rounded-full hover:border-neutral-400 transition-colors">
            取消
          </button>
        </div>
      </div>
    </>
  );
}

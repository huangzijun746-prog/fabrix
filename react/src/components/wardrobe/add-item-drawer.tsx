import { useState, useRef, useCallback } from "react";
import {
  X,
  Upload,
  Loader2,
  Sparkles,
  Plus,
  Image as ImageIcon,
  RefreshCw,
  Scissors,
  RotateCcw,
} from "lucide-react";
import { uploadImage } from "@/api/upload";
import { addWardrobeItem, aiRecognizeItem } from "@/api/wardrobe";
import { removeImageBackground } from "@/lib/background-removal";
import { toast } from "@/components/toast";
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

const CHECKER_BG: React.CSSProperties = {
  backgroundColor: "#fafafa",
  backgroundImage:
    "linear-gradient(45deg, #efefef 25%, transparent 25%), linear-gradient(-45deg, #efefef 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #efefef 75%), linear-gradient(-45deg, transparent 75%, #efefef 75%)",
  backgroundSize: "16px 16px",
  backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
};

export default function AddItemDrawer({ isOpen, onClose, onAdded }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const originalFileRef = useRef<File | null>(null);
  const originalUrlRef = useRef<string>("");

  const [imageUrl, setImageUrl] = useState("");
  const [isCutout, setIsCutout] = useState(false);
  const [autoCutout, setAutoCutout] = useState(true);
  const [cutoutMode, setCutoutMode] = useState<"ai" | "fast">("ai");
  const [cutoutLoading, setCutoutLoading] = useState(false);
  const [cutoutStage, setCutoutStage] = useState("");
  const [cutoutProgress, setCutoutProgress] = useState(0);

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
  const [aiFailed, setAiFailed] = useState(false);
  const reqSeqRef = useRef(0);

  const reset = useCallback(() => {
    reqSeqRef.current += 1;
    originalFileRef.current = null;
    originalUrlRef.current = "";
    setImageUrl(""); setIsCutout(false);
    setCutoutLoading(false); setCutoutStage(""); setCutoutProgress(0);
    setCategory("tops"); setTitle(""); setDesc("");
    setBrand(""); setColor(""); setTags([]); setTagInput("");
    setVector({ ...DEFAULT_VECTOR }); setDragOver(false);
    setAiAnalysis(null); setAiLoading(false); setAiFailed(false);
  }, []);

  const handleClose = () => { reset(); onClose(); };

  const runAIRecognize = useCallback(async (url: string, seq: number) => {
    setAiLoading(true);
    setAiFailed(false);
    try {
      const r = await aiRecognizeItem(url);
      if (seq !== reqSeqRef.current) return;
      setTitle(r.title);
      setDesc(r.desc);
      setTags(r.tags);
      setVector(r.vector);
      if (r.category) setCategory(r.category as Exclude<WardrobeCategory, "all">);
      if (r.color) setColor(r.color);
      if (r.analysis) setAiAnalysis(r.analysis);
      toast("AI 已自动识别并填充衣物信息", "success");
    } catch {
      if (seq === reqSeqRef.current) {
        setAiFailed(true);
      }
    } finally {
      if (seq === reqSeqRef.current) {
        setAiLoading(false);
      }
    }
  }, []);

  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const seq = ++reqSeqRef.current;
    originalFileRef.current = file;
    originalUrlRef.current = "";
    setIsCutout(false);
    setAiAnalysis(null);
    setAiFailed(false);

    let fileToUpload: File = file;
    let appliedCutout = false;

    if (autoCutout) {
      setCutoutLoading(true);
      setCutoutProgress(5);
      setCutoutStage(cutoutMode === "ai" ? "正在启动 AI 智能抠图…" : "正在快速去除纯色背景…");
      try {
        const res = await removeImageBackground(file, {
          mode: cutoutMode,
          fileName: file.name,
          onProgress: (pct, stage) => {
            if (seq === reqSeqRef.current) {
              setCutoutProgress(pct);
              setCutoutStage(stage);
            }
          },
        });
        if (seq !== reqSeqRef.current) return;
        fileToUpload = res.file;
        appliedCutout = true;
        if (res.engine === "fallback") {
          toast("已自动切换本地快速去底完成抠图", "info");
        }
      } catch {
        if (seq !== reqSeqRef.current) return;
        toast("抠图失败，已使用原图继续上传", "warn");
      } finally {
        if (seq === reqSeqRef.current) {
          setCutoutLoading(false);
        }
      }
    }

    setUploading(true);
    try {
      const url = await uploadImage(fileToUpload);
      if (seq !== reqSeqRef.current) return;
      if (!appliedCutout) {
        originalUrlRef.current = url;
      }
      setImageUrl(url);
      setIsCutout(appliedCutout);
      setUploading(false);
      // 上传完成后自动触发 AI 识图，减少一次手动点击
      await runAIRecognize(url, seq);
    } catch {
      /* toast handled */
      if (seq === reqSeqRef.current) setUploading(false);
    }
  };

  /** 对已上传图片手动执行/重新执行抠图 */
  const handleManualCutout = async (mode: "ai" | "fast") => {
    const source = originalFileRef.current || originalUrlRef.current || imageUrl;
    if (!source || cutoutLoading || uploading) return;
    const seq = ++reqSeqRef.current;
    setCutoutLoading(true);
    setCutoutProgress(5);
    setCutoutStage(mode === "ai" ? "正在启动 AI 智能抠图…" : "正在快速去除纯色背景…");
    try {
      const res = await removeImageBackground(source, {
        mode,
        fileName: originalFileRef.current?.name || "garment.png",
        onProgress: (pct, stage) => {
          if (seq === reqSeqRef.current) {
            setCutoutProgress(pct);
            setCutoutStage(stage);
          }
        },
      });
      if (seq !== reqSeqRef.current) return;
      setCutoutLoading(false);
      setUploading(true);
      const url = await uploadImage(res.file);
      if (seq !== reqSeqRef.current) return;
      setImageUrl(url);
      setIsCutout(true);
      toast(
        res.engine === "fallback"
          ? "已使用本地快速去底替换图片"
          : "去背景完成，已生成透明底衣物卡",
        "success"
      );
    } catch {
      if (seq === reqSeqRef.current) {
        toast("去背景失败，请稍后重试", "error");
      }
    } finally {
      if (seq === reqSeqRef.current) {
        setCutoutLoading(false);
        setUploading(false);
      }
    }
  };

  /** 恢复为未抠图的原始照片 */
  const handleRestoreOriginal = async () => {
    if (!originalFileRef.current && !originalUrlRef.current) return;
    const seq = ++reqSeqRef.current;
    if (originalUrlRef.current) {
      setImageUrl(originalUrlRef.current);
      setIsCutout(false);
      return;
    }
    if (originalFileRef.current) {
      setUploading(true);
      try {
        const url = await uploadImage(originalFileRef.current);
        if (seq !== reqSeqRef.current) return;
        originalUrlRef.current = url;
        setImageUrl(url);
        setIsCutout(false);
        toast("已恢复原始照片", "info");
      } finally {
        if (seq === reqSeqRef.current) setUploading(false);
      }
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleAI = async () => {
    if (!imageUrl || aiLoading) return;
    const seq = ++reqSeqRef.current;
    await runAIRecognize(imageUrl, seq);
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

  const busy = uploading || cutoutLoading || aiLoading;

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
          {/* 自动抠图设置条 */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-neutral-50 border border-neutral-100 px-3.5 py-2.5">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoCutout}
                onChange={(e) => setAutoCutout(e.target.checked)}
                className="accent-neutral-900 w-3.5 h-3.5 rounded"
              />
              <span className="text-xs font-medium text-neutral-800 flex items-center gap-1">
                <Scissors size={12} className="text-neutral-500" />
                入库自动去背景（透明底 PNG）
              </span>
            </label>
            {autoCutout && (
              <div className="inline-flex rounded-full bg-white border border-neutral-200 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setCutoutMode("ai")}
                  className={`px-2.5 py-0.5 rounded-full transition-colors ${
                    cutoutMode === "ai"
                      ? "bg-neutral-900 text-white font-medium"
                      : "text-neutral-500 hover:text-neutral-800"
                  }`}
                >
                  AI 精细抠图
                </button>
                <button
                  type="button"
                  onClick={() => setCutoutMode("fast")}
                  className={`px-2.5 py-0.5 rounded-full transition-colors ${
                    cutoutMode === "fast"
                      ? "bg-neutral-900 text-white font-medium"
                      : "text-neutral-500 hover:text-neutral-800"
                  }`}
                >
                  快速去纯色底
                </button>
              </div>
            )}
          </div>

          {/* Upload area */}
          {!imageUrl ? (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => !busy && fileRef.current?.click()}
              className={`relative flex flex-col items-center justify-center aspect-[4/3] rounded-2xl border-2 border-dashed cursor-pointer transition-all px-6 text-center ${dragOver
                ? "border-neutral-900 bg-neutral-50"
                : "border-neutral-200 bg-neutral-50/50 hover:border-neutral-400"
                }`}
            >
              {cutoutLoading ? (
                <div className="w-full max-w-xs flex flex-col items-center">
                  <Loader2 size={28} className="text-neutral-700 animate-spin" />
                  <p className="text-xs font-medium text-neutral-700 mt-3">{cutoutStage || "正在抠图去背景…"}</p>
                  <div className="w-full h-1.5 bg-neutral-200 rounded-full overflow-hidden mt-2.5">
                    <div
                      className="h-full bg-neutral-900 rounded-full transition-all duration-300"
                      style={{ width: `${cutoutProgress}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-neutral-400 mt-1.5">
                    {cutoutMode === "ai" ? "首次使用会缓存轻量抠图模型，后续秒级完成" : "纯本地边缘分离，极速生成透明底"}
                  </p>
                </div>
              ) : uploading ? (
                <>
                  <Loader2 size={28} className="text-neutral-400 animate-spin" />
                  <p className="text-xs text-neutral-400 mt-3">上传中…</p>
                </>
              ) : (
                <>
                  <div className="w-12 h-12 rounded-2xl bg-neutral-100 flex items-center justify-center mb-3">
                    <Upload size={20} className="text-neutral-400" />
                  </div>
                  <p className="text-xs font-medium text-neutral-700">点击或拖拽上传衣物图片</p>
                  <p className="text-[10px] text-neutral-400 mt-1">
                    {autoCutout
                      ? "上传后自动抠图去背景 + AI 识图填充，可直接用于杂志拼贴画布"
                      : "支持 JPG / PNG / WebP，上传后自动 AI 识图填充"}
                  </p>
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
            <div className="space-y-2">
              <div className="relative">
                <div
                  className="relative rounded-2xl overflow-hidden aspect-[4/3] border border-neutral-100"
                  style={isCutout ? CHECKER_BG : undefined}
                >
                  <img
                    src={imageUrl}
                    alt="preview"
                    className={`w-full h-full ${
                      isCutout
                        ? "object-contain p-4 drop-shadow-[0_12px_18px_rgba(0,0,0,0.16)]"
                        : "object-cover"
                    }`}
                  />
                  {isCutout && !cutoutLoading && !aiLoading && (
                    <span className="absolute top-3 left-3 inline-flex items-center gap-1 text-[10px] font-medium bg-neutral-900/80 text-white backdrop-blur-sm px-2.5 py-1 rounded-full">
                      <Scissors size={10} /> 透明底已生成
                    </span>
                  )}
                  {(cutoutLoading || uploading || aiLoading) && (
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 text-white px-6 text-center">
                      <Loader2 size={24} className="animate-spin" />
                      <span className="text-xs font-medium tracking-wide">
                        {cutoutLoading
                          ? cutoutStage || "正在抠图去背景…"
                          : uploading
                            ? "正在上传图片…"
                            : "AI 正在识别服装特征…"}
                      </span>
                      {cutoutLoading && (
                        <div className="w-44 h-1.5 bg-white/25 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-white rounded-full transition-all duration-300"
                            style={{ width: `${cutoutProgress}%` }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="absolute bottom-3 inset-x-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileRef.current?.click()}
                    className="flex-1 min-w-[90px] flex items-center justify-center gap-1.5 bg-white/90 backdrop-blur-sm text-neutral-700 text-xs font-medium py-2 rounded-xl hover:bg-white transition-colors disabled:opacity-50"
                  >
                    <ImageIcon size={12} /> 更换图片
                  </button>
                  {isCutout ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRestoreOriginal}
                      className="flex-1 min-w-[90px] flex items-center justify-center gap-1.5 bg-white/90 backdrop-blur-sm text-neutral-700 text-xs font-medium py-2 rounded-xl hover:bg-white transition-colors disabled:opacity-50"
                    >
                      <RotateCcw size={12} /> 恢复原图
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleManualCutout(cutoutMode)}
                      className="flex-1 min-w-[90px] flex items-center justify-center gap-1.5 bg-white/90 backdrop-blur-sm text-neutral-900 text-xs font-medium py-2 rounded-xl hover:bg-white transition-colors disabled:opacity-50"
                    >
                      <Scissors size={12} /> 一键去背景
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleAI}
                    disabled={busy}
                    className="flex-1 min-w-[90px] flex items-center justify-center gap-1.5 bg-black/75 backdrop-blur-sm text-white text-xs font-medium py-2 rounded-xl hover:bg-black/90 transition-colors disabled:opacity-60"
                  >
                    {aiLoading ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : aiAnalysis || aiFailed ? (
                      <RefreshCw size={12} />
                    ) : (
                      <Sparkles size={12} />
                    )}
                    {aiLoading ? "识别中…" : aiFailed ? "重试识图" : aiAnalysis ? "重新识图" : "AI 识图"}
                  </button>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }}
                />
              </div>

              {isCutout && (
                <div className="flex items-center justify-between text-[11px] text-neutral-400 px-1">
                  <span>觉得边缘不够理想？可切换另一模式重试</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleManualCutout(cutoutMode === "ai" ? "fast" : "ai")}
                    className="text-neutral-700 underline underline-offset-2 hover:text-neutral-900 disabled:opacity-40"
                  >
                    用「{cutoutMode === "ai" ? "快速去纯色底" : "AI 精细抠图"}」重抠
                  </button>
                </div>
              )}
            </div>
          )}

          {aiFailed && !aiLoading && (
            <p className="text-xs text-amber-600 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
              自动识图未完成，您可点击「重试识图」，或直接手动填写下方信息入库。
            </p>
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
            disabled={!imageUrl || !title.trim() || saving || busy}
            className="flex-1 bg-neutral-900 text-white text-sm font-medium py-3 rounded-full hover:bg-neutral-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {(saving || busy) && <Loader2 size={13} className="animate-spin" />}
            {saving
              ? "保存中…"
              : cutoutLoading
                ? "抠图中…"
                : aiLoading
                  ? "AI 识别中…"
                  : "添加到衣橱"}
          </button>
          <button onClick={handleClose} className="px-5 py-3 text-sm text-neutral-600 border border-neutral-200 rounded-full hover:border-neutral-400 transition-colors">
            取消
          </button>
        </div>
      </div>
    </>
  );
}

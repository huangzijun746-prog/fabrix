/**
 * AI 生图组件
 * 模板选择器 + 变量输入 + 生成预览 + 插入回调
 */

import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/http";
import { Sparkles, X, Loader2, Wand2, Image as ImageIcon } from "lucide-react";

// ── 类型 ─────────────────────────────────────────────────────

interface Template {
    id: string;
    name: string;
    desc: string;
    size: string;
    category: string;
    variables: string[];
}

interface Props {
    /** 生成成功后回调，传入图片 URL */
    onGenerated: (url: string) => void;
    /** 关闭回调 */
    onClose: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {
    outfit: "穿搭展示",
    product: "商品拍摄",
    scene: "场景氛围",
    artistic: "艺术风格",
};

const VARIABLE_LABELS: Record<string, { label: string; placeholder: string }> = {
    product: { label: "商品/穿搭描述", placeholder: "例：白色oversized卫衣 + 黑色工装裤" },
    style: { label: "风格关键词", placeholder: "例：简约、日系、复古" },
    color: { label: "主色调", placeholder: "例：黑白、莫兰迪色" },
    scene: { label: "场景描述", placeholder: "例：咖啡厅、城市街头" },
    prompt: { label: "自定义提示词", placeholder: "输入详细的图片描述..." },
};

const SIZE_OPTIONS = [
    { value: "1024x1024", label: "1:1 方形" },
    { value: "1024x1536", label: "2:3 竖版" },
    { value: "1536x1024", label: "3:2 横版" },
];

// ── 组件 ─────────────────────────────────────────────────────

export default function AiImageGenerator({ onGenerated, onClose }: Props) {
    const [templates, setTemplates] = useState<Template[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedId, setSelectedId] = useState<string>("");
    const [variables, setVariables] = useState<Record<string, string>>({});
    const [size, setSize] = useState<string>("1024x1024");
    const [generating, setGenerating] = useState(false);
    const [previewUrl, setPreviewUrl] = useState<string>("");
    const [error, setError] = useState("");
    const [categoryFilter, setCategoryFilter] = useState<string>("all");

    // 加载模板列表
    useEffect(() => {
        (async () => {
            try {
                const res = await api.get<Template[]>("/v1/ai/image-templates");
                setTemplates(res);
                if (res.length > 0) setSelectedId(res[0].id);
            } catch {
                setError("加载模板失败");
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    // 选中模板时重置变量
    const selectTemplate = useCallback((id: string) => {
        setSelectedId(id);
        setVariables({});
        setPreviewUrl("");
        setError("");
        const tpl = templates.find((t) => t.id === id);
        if (tpl) setSize(tpl.size);
    }, [templates]);

    // 从 API 返回的 variables 字段获取所需变量
    const selectedTemplate = templates.find((t) => t.id === selectedId);
    const requiredVars = selectedTemplate?.variables ?? [];

    // 筛选后的模板
    const filteredTemplates =
        categoryFilter === "all"
            ? templates
            : templates.filter((t) => t.category === categoryFilter);

    // 获取所有分类
    const categories = ["all", ...Array.from(new Set(templates.map((t) => t.category)))];

    // 生成图片
    const handleGenerate = async () => {
        if (!selectedId) return;

        setError("");
        setGenerating(true);
        setPreviewUrl("");

        try {
            const res = await api.post<{ url: string }>("/v1/ai/generate-image", {
                templateId: selectedId,
                variables,
                ...(selectedId === "free-prompt" ? { size } : {}),
            });
            setPreviewUrl(res.url);
        } catch (e: any) {
            setError(e?.message || "生成失败，请稍后再试");
        } finally {
            setGenerating(false);
        }
    };

    // 确认插入
    const handleInsert = () => {
        if (previewUrl) {
            onGenerated(previewUrl);
            onClose();
        }
    };

    return (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
            <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-pink-500 flex items-center justify-center">
                            <Sparkles size={16} className="text-white" />
                        </div>
                        <h2 className="text-lg font-semibold text-neutral-900">AI 智能生图</h2>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-neutral-100 transition-colors">
                        <X size={18} className="text-neutral-500" />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-6 space-y-5">
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 size={24} className="animate-spin text-neutral-400" />
                            <span className="ml-2 text-sm text-neutral-400">加载模板中...</span>
                        </div>
                    ) : (
                        <>
                            {/* 分类筛选 */}
                            <div className="flex gap-2 flex-wrap">
                                {categories.map((cat) => (
                                    <button
                                        key={cat}
                                        onClick={() => setCategoryFilter(cat)}
                                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${categoryFilter === cat
                                            ? "bg-neutral-900 text-white"
                                            : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                                            }`}
                                    >
                                        {cat === "all" ? "全部" : CATEGORY_LABELS[cat] || cat}
                                    </button>
                                ))}
                            </div>

                            {/* 模板卡片 */}
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                {filteredTemplates.map((tpl) => (
                                    <button
                                        key={tpl.id}
                                        onClick={() => selectTemplate(tpl.id)}
                                        className={`p-3 rounded-xl border text-left transition-all ${selectedId === tpl.id
                                            ? "border-violet-400 bg-violet-50 ring-1 ring-violet-200"
                                            : "border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50"
                                            }`}
                                    >
                                        <div className="flex items-center gap-1.5 mb-1">
                                            <Wand2 size={12} className={selectedId === tpl.id ? "text-violet-500" : "text-neutral-400"} />
                                            <span className={`text-sm font-medium ${selectedId === tpl.id ? "text-violet-700" : "text-neutral-700"}`}>
                                                {tpl.name}
                                            </span>
                                        </div>
                                        <p className="text-xs text-neutral-400 line-clamp-2">{tpl.desc}</p>
                                    </button>
                                ))}
                            </div>

                            {/* 变量输入 */}
                            {selectedTemplate && requiredVars.length > 0 && (
                                <div className="space-y-3">
                                    <h3 className="text-sm font-medium text-neutral-700">参数设置</h3>
                                    {requiredVars.map((varKey) => {
                                        const meta = VARIABLE_LABELS[varKey] || {
                                            label: varKey,
                                            placeholder: `请输入 ${varKey}`,
                                        };
                                        return (
                                            <div key={varKey}>
                                                <label className="block text-xs font-medium text-neutral-500 mb-1">
                                                    {meta.label}
                                                </label>
                                                {varKey === "prompt" ? (
                                                    <textarea
                                                        value={variables[varKey] || ""}
                                                        onChange={(e) =>
                                                            setVariables((v) => ({ ...v, [varKey]: e.target.value }))
                                                        }
                                                        placeholder={meta.placeholder}
                                                        rows={3}
                                                        className="w-full px-3 py-2 border border-neutral-200 rounded-xl text-sm resize-none focus:outline-none focus:border-violet-400 placeholder:text-neutral-300"
                                                    />
                                                ) : (
                                                    <input
                                                        type="text"
                                                        value={variables[varKey] || ""}
                                                        onChange={(e) =>
                                                            setVariables((v) => ({ ...v, [varKey]: e.target.value }))
                                                        }
                                                        placeholder={meta.placeholder}
                                                        className="w-full px-3 py-2 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:border-violet-400 placeholder:text-neutral-300"
                                                    />
                                                )}
                                            </div>
                                        );
                                    })}

                                    {/* 自由模式尺寸选择 */}
                                    {selectedId === "free-prompt" && (
                                        <div>
                                            <label className="block text-xs font-medium text-neutral-500 mb-1">图片尺寸</label>
                                            <div className="flex gap-2">
                                                {SIZE_OPTIONS.map((opt) => (
                                                    <button
                                                        key={opt.value}
                                                        onClick={() => setSize(opt.value)}
                                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${size === opt.value
                                                            ? "bg-violet-100 text-violet-700 border border-violet-300"
                                                            : "bg-neutral-100 text-neutral-600 border border-transparent hover:bg-neutral-200"
                                                            }`}
                                                    >
                                                        {opt.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* 错误提示 */}
                            {error && (
                                <div className="px-4 py-3 bg-rose-50 border border-rose-100 rounded-xl text-sm text-rose-600">
                                    {error}
                                </div>
                            )}

                            {/* 预览区 */}
                            {(generating || previewUrl) && (
                                <div className="space-y-3">
                                    <h3 className="text-sm font-medium text-neutral-700">生成预览</h3>
                                    <div className="relative rounded-xl border border-neutral-200 overflow-hidden bg-neutral-50 aspect-square max-w-xs mx-auto">
                                        {generating ? (
                                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                                                <div className="relative">
                                                    <div className="w-12 h-12 rounded-full border-2 border-violet-200 border-t-violet-500 animate-spin" />
                                                    <Sparkles size={16} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-violet-500" />
                                                </div>
                                                <span className="text-sm text-neutral-400">AI 生成中，请稍候...</span>
                                            </div>
                                        ) : previewUrl ? (
                                            <img src={previewUrl} alt="AI 生成预览" className="w-full h-full object-cover" />
                                        ) : null}
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Footer */}
                <div className="border-t border-neutral-100 px-6 py-4 flex gap-3 justify-end">
                    <button
                        onClick={onClose}
                        className="px-5 py-2.5 rounded-xl text-sm font-medium bg-neutral-100 text-neutral-600 hover:bg-neutral-200 transition-colors"
                    >
                        取消
                    </button>

                    {previewUrl ? (
                        <button
                            onClick={handleInsert}
                            className="px-5 py-2.5 rounded-xl text-sm font-medium bg-neutral-900 text-white hover:bg-neutral-800 transition-colors flex items-center gap-1.5"
                        >
                            <ImageIcon size={14} />
                            插入图片
                        </button>
                    ) : (
                        <button
                            onClick={handleGenerate}
                            disabled={generating || !selectedId}
                            className="px-5 py-2.5 rounded-xl text-sm font-medium bg-gradient-to-r from-violet-600 to-pink-500 text-white hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                        >
                            {generating ? (
                                <>
                                    <Loader2 size={14} className="animate-spin" />
                                    生成中...
                                </>
                            ) : (
                                <>
                                    <Sparkles size={14} />
                                    开始生成
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

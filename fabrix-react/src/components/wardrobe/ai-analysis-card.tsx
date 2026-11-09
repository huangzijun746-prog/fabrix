/**
 * AIAnalysisCard — AI 服装分析结果展示组件
 *
 * 展示 AI 识图返回的结构化分析数据（风格定位、视觉元素、结构细节、时尚解读、搭配建议）。
 * 支持折叠/展开。
 */
import { useState } from "react";
import { Sparkles, ChevronDown, Eye, Scissors, TrendingUp, Shirt } from "lucide-react";
import type { AIAnalysis } from "@/api/types";

interface Props {
    analysis: AIAnalysis;
    className?: string;
}

const SECTIONS: {
    key: keyof AIAnalysis;
    label: string;
    icon: React.ReactNode;
}[] = [
        { key: "style_identity", label: "风格定位", icon: <Sparkles size={13} /> },
        { key: "visual_elements", label: "视觉元素", icon: <Eye size={13} /> },
        { key: "structure_details", label: "结构细节", icon: <Scissors size={13} /> },
        { key: "fashion_analysis", label: "时尚解读", icon: <TrendingUp size={13} /> },
        { key: "matching_advice", label: "搭配建议", icon: <Shirt size={13} /> },
    ];

export default function AIAnalysisCard({ analysis, className = "" }: Props) {
    const [expanded, setExpanded] = useState(true);

    const hasContent = SECTIONS.some((s) => analysis[s.key]);
    if (!hasContent) return null;

    return (
        <div className={`bg-gradient-to-br from-violet-50/80 to-blue-50/80 rounded-xl border border-violet-100/60 overflow-hidden ${className}`}>
            {/* Header */}
            <button
                onClick={() => setExpanded(!expanded)}
                className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-white/30 transition-colors"
            >
                <span className="flex items-center gap-1.5 text-xs font-semibold text-violet-700">
                    <Sparkles size={13} className="text-violet-500" />
                    AI 分析结果
                </span>
                <ChevronDown
                    size={14}
                    className={`text-violet-400 transition-transform ${expanded ? "rotate-180" : ""}`}
                />
            </button>

            {/* Content */}
            {expanded && (
                <div className="px-3 pb-3 space-y-2">
                    {SECTIONS.map((section) => {
                        const value = analysis[section.key];
                        if (!value) return null;
                        return (
                            <div key={section.key} className="bg-white/60 rounded-lg px-3 py-2">
                                <div className="flex items-center gap-1.5 mb-1">
                                    <span className="text-violet-500">{section.icon}</span>
                                    <span className="text-[11px] font-medium text-violet-600">{section.label}</span>
                                </div>
                                <p className="text-xs text-neutral-700 leading-relaxed">{value}</p>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

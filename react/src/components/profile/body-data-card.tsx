/**
 * BodyDataCard — 用户人体数据卡片
 *
 * 展示身高、体重、三维（胸围/腰围/臀围），支持 Modal 编辑。
 */
import { useState, useCallback, useMemo } from "react";
import { Ruler, Weight, Edit3, X, Save, Sparkles } from "lucide-react";
import { useAuthStore } from "@/store/auth";
import { useCacheStore } from "@/store/cache";
import { updateProfile } from "@/api/user";
import { toast } from "@/components/toast";

interface BodyField {
    key: "height" | "weight" | "bust" | "waist" | "hip";
    label: string;
    unit: string;
    icon: React.ReactNode;
    min: number;
    max: number;
    step: number;
}

const BODY_FIELDS: BodyField[] = [
    { key: "height", label: "身高", unit: "cm", icon: <Ruler size={14} />, min: 50, max: 250, step: 0.5 },
    { key: "weight", label: "体重", unit: "kg", icon: <Weight size={14} />, min: 20, max: 300, step: 0.5 },
    { key: "bust", label: "胸围", unit: "cm", icon: <Ruler size={14} />, min: 50, max: 200, step: 0.5 },
    { key: "waist", label: "腰围", unit: "cm", icon: <Ruler size={14} />, min: 40, max: 200, step: 0.5 },
    { key: "hip", label: "臀围", unit: "cm", icon: <Ruler size={14} />, min: 50, max: 200, step: 0.5 },
];

type BodyData = Record<"height" | "weight" | "bust" | "waist" | "hip", number | null | undefined>;

/** 与后端 AiPrompts.describeBodyProfile 对齐的体型推导，用于个人中心直观反馈 */
function deriveBodyShape(
    bust?: number | null,
    waist?: number | null,
    hip?: number | null,
): { name: string; tip: string } | null {
    if (bust == null || waist == null || hip == null || bust <= 0 || hip <= 0) return null;
    const waistToHip = waist / hip;
    const waistToBust = waist / bust;
    if (Math.abs(bust - hip) <= 5 && waistToHip <= 0.76 && waistToBust <= 0.76) {
        return { name: "沙漏型", tip: "AI 搭配将优先凸显腰线与曲线比例" };
    }
    if (hip - bust >= 5) {
        return { name: "梨型", tip: "AI 搭配将注重上身焦点与高腰直筒修饰" };
    }
    if (bust - hip >= 5) {
        return { name: "倒三角型", tip: "AI 搭配将优选垂坠简洁上装与平衡感下装" };
    }
    if (waistToHip >= 0.85 && waistToBust >= 0.85) {
        return { name: "苹果型", tip: "AI 搭配将偏向利落 V 领与纵向延伸版型" };
    }
    return { name: "直筒 H 型", tip: "AI 搭配将注重叠穿层次与高腰比例塑造" };
}

export default function BodyDataCard() {
    const user = useAuthStore((s) => s.user);
    const updateUser = useAuthStore((s) => s.updateUser);
    const invalidateCache = useCacheStore((s) => s.invalidate);
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState<BodyData>({
        height: null,
        weight: null,
        bust: null,
        waist: null,
        hip: null,
    });

    const bodyShape = useMemo(
        () => deriveBodyShape(user?.bust, user?.waist, user?.hip),
        [user?.bust, user?.waist, user?.hip],
    );

    const openEditor = useCallback(() => {
        setForm({
            height: user?.height ?? null,
            weight: user?.weight ?? null,
            bust: user?.bust ?? null,
            waist: user?.waist ?? null,
            hip: user?.hip ?? null,
        });
        setEditing(true);
    }, [user]);

    const handleSave = useCallback(async () => {
        setSaving(true);
        try {
            // 只发送有值的字段
            const patch: Record<string, number> = {};
            for (const f of BODY_FIELDS) {
                const v = form[f.key];
                if (v != null && !isNaN(v)) patch[f.key] = v;
            }
            const updated = await updateProfile(patch);
            updateUser(updated);
            invalidateCache("feed:wardrobeOutfit");
            toast("身体数据已保存，AI 搭配将按最新体型推荐", "success");
            setEditing(false);
        } catch {
            // toast 由 http.ts 全局处理
        } finally {
            setSaving(false);
        }
    }, [form, updateUser, invalidateCache]);

    const hasData = BODY_FIELDS.some((f) => user?.[f.key] != null);

    return (
        <>
            {/* 卡片展示 */}
            <div className="mx-4 lg:mx-8 mt-3">
                <div className="bg-white rounded-2xl border border-neutral-100 p-4" style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
                    <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-semibold text-neutral-900 flex items-center gap-1.5">
                            <Ruler size={14} className="text-neutral-400" />
                            我的身体数据
                        </h3>
                        <button
                            onClick={openEditor}
                            className="text-xs text-neutral-400 hover:text-neutral-600 flex items-center gap-1 transition-colors"
                        >
                            <Edit3 size={12} />
                            {hasData ? "编辑" : "设置"}
                        </button>
                    </div>

                    {hasData ? (
                        <div className="space-y-3">
                            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                                {BODY_FIELDS.map((f) => {
                                    const val = user?.[f.key];
                                    return (
                                        <div key={f.key} className="bg-neutral-50 rounded-xl px-3 py-2.5 text-center">
                                            <p className="text-[10px] text-neutral-400 mb-0.5">{f.label}</p>
                                            <p className="text-sm font-semibold text-neutral-900">
                                                {val != null ? val : "--"}
                                                <span className="text-[10px] text-neutral-400 font-normal ml-0.5">{f.unit}</span>
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                            {bodyShape && (
                                <div className="flex items-center gap-2 rounded-xl bg-neutral-50/90 border border-neutral-100 px-3 py-2">
                                    <span className="inline-flex items-center gap-1 shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full bg-neutral-900 text-white">
                                        <Sparkles size={10} />
                                        {bodyShape.name}
                                    </span>
                                    <p className="text-[11px] text-neutral-500 leading-snug">
                                        {bodyShape.tip}
                                    </p>
                                </div>
                            )}
                        </div>
                    ) : (
                        <button
                            onClick={openEditor}
                            className="w-full py-4 text-xs text-neutral-400 border border-dashed border-neutral-200 rounded-xl hover:border-neutral-300 hover:text-neutral-500 transition-colors"
                        >
                            点击设置你的身体数据，获得更精准的穿搭推荐
                        </button>
                    )}
                </div>
            </div>

            {/* 编辑 Modal */}
            {editing && (
                <div className="fixed inset-0 z-99 flex items-end sm:items-center justify-center">
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setEditing(false)} />
                    <div className="relative bg-white w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl p-5 pb-8 sm:pb-5 animate-slideUp">
                        {/* Header */}
                        <div className="flex items-center justify-between mb-5">
                            <h3 className="text-base font-semibold text-neutral-900">编辑身体数据</h3>
                            <button onClick={() => setEditing(false)} className="p-1 hover:bg-neutral-100 rounded-lg transition-colors">
                                <X size={18} className="text-neutral-400" />
                            </button>
                        </div>

                        {/* Form */}
                        <div className="space-y-4">
                            {BODY_FIELDS.map((f) => (
                                <div key={f.key} className="flex items-center gap-3">
                                    <label className="w-12 text-sm text-neutral-600 shrink-0 text-right">{f.label}</label>
                                    <div className="flex-1 relative">
                                        <input
                                            type="number"
                                            min={f.min}
                                            max={f.max}
                                            step={f.step}
                                            value={form[f.key] ?? ""}
                                            onChange={(e) => {
                                                const v = e.target.value === "" ? null : parseFloat(e.target.value);
                                                setForm((prev) => ({ ...prev, [f.key]: v }));
                                            }}
                                            placeholder={`${f.min}~${f.max}`}
                                            className="w-full border border-neutral-200 rounded-xl px-3 py-2.5 text-sm text-neutral-900 focus:outline-none focus:border-neutral-400 focus:ring-1 focus:ring-neutral-200 transition-colors pr-10"
                                        />
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-neutral-400">{f.unit}</span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2 mt-5">
                            <button
                                onClick={() => setEditing(false)}
                                className="flex-1 py-2.5 text-sm text-neutral-600 bg-neutral-100 rounded-xl hover:bg-neutral-200 transition-colors"
                            >
                                取消
                            </button>
                            <button
                                onClick={handleSave}
                                disabled={saving}
                                className="flex-1 py-2.5 text-sm text-white bg-neutral-900 rounded-xl hover:bg-neutral-800 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
                            >
                                {saving ? (
                                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                ) : (
                                    <>
                                        <Save size={14} />
                                        保存
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

/**
 * OutfitPage — AI 搭配
 * 三种模式：
 *  - AI 推荐：AI 从衣橱挑一套，可收藏
 *  - 自己搭：用户挑几件组成一套，AI 点评这个组合
 *  - 今日实拍：上传全身照，AI 点评真实上身效果
 */
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles, RefreshCw, Shirt, X, Loader2, Heart, Trash2, ArrowRight, Check, Camera, PenLine, Layers } from "lucide-react";
import { Button } from "@heroui/button";
import { useWeather, useSchedule, useWardrobeOutfit } from "@/hooks/use-feed";
import { useSavedOutfits } from "@/hooks/use-outfit";
import { getWardrobeItems, critiqueOutfit, critiqueWornLook, type OutfitCritique } from "@/api/wardrobe";
import { uploadImage } from "@/api/upload";
import { CritiqueCard } from "@/components/wardrobe/critique-card";
import SavedOutfitDrawer from "@/components/wardrobe/saved-outfit-drawer";
import type { FlatlayGarment } from "@/components/wardrobe/flatlay-studio";
import PublishModal from "@/components/feed/publish-modal";
import { PickCard, PickCardIconBadge } from "@/components/pick-card";
import type { SavedOutfit, WardrobeItem } from "@/api/types";

type Mode = "ai" | "manual" | "worn";

const MODES: { id: Mode; label: string; icon: typeof Sparkles }[] = [
  { id: "ai", label: "AI 推荐", icon: Sparkles },
  { id: "manual", label: "自己搭", icon: PenLine },
  { id: "worn", label: "今日实拍", icon: Camera },
];

/** 穿搭角色的自然顺序，用于排列展示与提示词里的单品 */
const ROLE_ORDER = ["外套", "上衣", "连衣裙", "裤装", "下装", "鞋子", "配饰"];

/** 衣物分类码 → 穿搭角色 */
const CATEGORY_ROLE: Record<string, string> = {
  tops: "上衣",
  bottoms: "裤装",
  outerwear: "外套",
  dresses: "连衣裙",
  shoes: "鞋子",
  accessories: "配饰",
};

/** 收藏搭配卡片 */
function SavedOutfitCard({
  outfit,
  onOpen,
  onDelete,
}: {
  outfit: SavedOutfit;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const items = outfit.items ?? [];
  const cover = outfit.imageUrl || items[0]?.image;
  return (
    <div
      className="group bg-white rounded-2xl border border-neutral-100 overflow-hidden cursor-pointer hover:border-neutral-300 transition-colors"
      style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
    >
      <div className="relative aspect-[4/5] bg-neutral-100">
        {cover ? (
          <img src={cover} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Shirt size={26} className="text-neutral-300" />
          </div>
        )}
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent text-white text-[10px] px-2 pt-5 pb-1.5 flex items-center gap-1">
          {items.length} 件 · 查看详情
        </span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/50 backdrop-blur-sm text-white flex items-center justify-center transition-opacity lg:opacity-0 lg:group-hover:opacity-100"
        >
          <Trash2 size={12} />
        </button>
      </div>
      <div className="p-3">
        <div className="flex -space-x-2 mb-2">
          {items.slice(0, 4).map((it) => (
            <img key={it.id} src={it.image} alt="" className="w-7 h-7 rounded-full border-2 border-white object-cover" />
          ))}
        </div>
        <p className="text-[11px] text-neutral-500 line-clamp-2 leading-relaxed">{outfit.reason}</p>
      </div>
    </div>
  );
}

export default function OutfitPage() {
  const navigate = useNavigate();
  const { data: weather } = useWeather();
  const { data: schedule } = useSchedule();
  const { data: outfit, loading, empty, refresh } = useWardrobeOutfit({
    weather: weather ? `${weather.condition} ${weather.temp}` : undefined,
    schedule: schedule.map((e) => e.label),
  });
  const saved = useSavedOutfits();

  const [mode, setMode] = useState<Mode>("ai");
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  // ── 自己搭 ──
  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [wardrobeReady, setWardrobeReady] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [critique, setCritique] = useState<OutfitCritique | null>(null);
  const [critiquing, setCritiquing] = useState(false);

  // ── 今日实拍 ──
  const [photoUrl, setPhotoUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [wornCritique, setWornCritique] = useState<OutfitCritique | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // ── 收藏搭配抽屉 / 发布到时尚社区 ──
  const [openOutfit, setOpenOutfit] = useState<SavedOutfit | null>(null);
  const [publishInitial, setPublishInitial] = useState<
    { images: string[]; title: string; desc: string; topics?: string[] } | undefined
  >(undefined);
  const [manualSaving, setManualSaving] = useState(false);
  const [manualSavedFlash, setManualSavedFlash] = useState(false);

  // 切到「自己搭」时按需拉取衣橱（避免首屏多打一个请求）
  useEffect(() => {
    if (mode !== "manual" || wardrobeReady) return;
    getWardrobeItems("all")
      .then(setWardrobe)
      .catch(() => setWardrobe([]))
      .finally(() => setWardrobeReady(true));
  }, [mode, wardrobeReady]);

  // 换模式时清掉上一个模式的结果，避免串味
  const switchMode = (next: Mode) => {
    setMode(next);
    setCritique(null);
    setWornCritique(null);
  };

  const togglePick = (id: string) => {
    setCritique(null);
    setPicked((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 8 ? prev : [...prev, id],
    );
  };

  const handleCritiqueManual = async () => {
    if (picked.length < 2 || critiquing) return;
    setCritiquing(true);
    setCritique(null);
    try {
      setCritique(await critiqueOutfit(picked));
    } catch {
      // toast handled by http
    } finally {
      setCritiquing(false);
    }
  };

  const handlePickPhoto = async (file: File) => {
    if (!file.type.startsWith("image/") || uploading) return;
    setUploading(true);
    setWornCritique(null);
    try {
      const url = await uploadImage(file);
      setPhotoUrl(url);
      const res = await critiqueWornLook(url);
      setWornCritique(res);
    } catch {
      setPhotoUrl("");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!outfit?.items?.length || saving) return;
    setSaving(true);
    try {
      await saved.save({
        reason: outfit.reason,
        itemIds: outfit.items.map((i) => i.id),
      });
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1600);
    } finally {
      setSaving(false);
    }
  };

  /** 自己搭：收藏用户亲手挑的这套 */
  const handleSaveManual = async () => {
    if (picked.length < 2 || manualSaving) return;
    setManualSaving(true);
    try {
      await saved.save({
        reason: `自己搭的 ${picked.length} 件`,
        itemIds: picked,
      });
      setManualSavedFlash(true);
      setTimeout(() => setManualSavedFlash(false), 1600);
    } finally {
      setManualSaving(false);
    }
  };

  /** 从抽屉把这套搭配带去发布到时尚社区 */
  const handlePublishOutfit = (o: SavedOutfit) => {
    const scene = (o.items ?? [])
      .map((i) => i.label)
      .filter((v, i, arr) => v && arr.indexOf(v) === i)
      .join(" + ");
    const imgs = o.imageUrl
      ? [o.imageUrl, ...(o.items ?? []).map((i) => i.image)].slice(0, 9)
      : (o.items ?? []).map((i) => i.image).slice(0, 9);
    setPublishInitial({
      images: imgs,
      title: scene ? `我的${scene}搭配` : "我的搭配",
      desc: o.reason || "",
    });
    setOpenOutfit(null);
  };

  /** 跳转到独立「画布工作台（/studio）」进行杂志风拼贴 */
  const openFlatlayFromAI = () => {
    if (!outfit?.items?.length) return;
    const items: FlatlayGarment[] = outfit.items.map((it) => ({
      id: it.id,
      name: it.name,
      image: it.image,
      category: it.category,
      label: it.label,
    }));
    navigate("/studio", {
      state: {
        items,
        title: "TODAY'S LOOKBOOK",
        note: outfit.reason || "",
      },
    });
  };

  const openFlatlayFromManual = () => {
    if (pickedItems.length < 2) return;
    const items: FlatlayGarment[] = pickedItems.map((w) => ({
      id: w.id,
      name: w.title,
      image: w.image,
      category: w.category,
      color: w.color,
    }));
    navigate("/studio", {
      state: {
        items,
        title: "MY FLAT-LAY EDIT",
        note: critique?.verdict || `自选 ${pickedItems.length} 件单品杂志风拼贴`,
      },
    });
  };

  const openFlatlayFromSaved = (o: SavedOutfit) => {
    const list = o.items ?? [];
    if (list.length === 0) return;
    setOpenOutfit(null);
    const items: FlatlayGarment[] = list.map((it) => ({
      id: it.id,
      name: it.name,
      image: it.image,
      category: it.category,
      label: it.label,
      color: it.color,
    }));
    navigate("/studio", {
      state: {
        items,
        title: "ARCHIVE LOOKBOOK",
        note: o.reason || "",
      },
    });
  };

  /** 自己搭：把选中的单品按穿搭角色排序后展示 */
  const pickedItems = wardrobe
    .filter((w) => picked.includes(w.id))
    .sort((a, b) => {
      const rank = (c: string) => {
        const i = ROLE_ORDER.indexOf(CATEGORY_ROLE[c] ?? "");
        return i === -1 ? ROLE_ORDER.length : i;
      };
      return rank(a.category) - rank(b.category);
    });

  return (
    <div className="min-h-full bg-neutral-50 text-neutral-900 flex flex-col pb-20 lg:pb-0">

      {/* ── Header ── */}
      <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-neutral-100/60">
        <div className="px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#1a1a2e] via-[#2d2d44] to-[#1e1e32] flex items-center justify-center">
              <Sparkles size={14} className="text-white" />
            </div>
            <span className="text-sm font-semibold tracking-tight">AI 搭配</span>
          </div>
          <button
            onClick={refresh}
            className="w-9 h-9 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 transition-colors"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      <div className="px-6 lg:px-8 py-5 space-y-6 max-w-[1400px] w-full mx-auto">

        {/* ── 模式切换 ── */}
        <section>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="inline-flex bg-neutral-100 rounded-full p-1">
              {MODES.map((m) => {
                const Icon = m.icon;
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => switchMode(m.id)}
                    className={`flex items-center gap-1.5 text-xs px-3.5 py-1.5 rounded-full transition-all ${
                      active ? "bg-white text-neutral-900 shadow-sm font-medium" : "text-neutral-500 hover:text-neutral-700"
                    }`}
                  >
                    <Icon size={12} />
                    {m.label}
                  </button>
                );
              })}
            </div>
            {mode === "ai" && (
              <button
                onClick={refresh}
                className="flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-900 transition-colors"
              >
                <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
                换一套
              </button>
            )}
          </div>
        </section>

        <div key={mode} className="animate-rise space-y-6">
        {mode === "ai" ? (
          empty && !loading ? (
            <div className="bg-white rounded-2xl border border-neutral-100 px-6 py-14 flex flex-col items-center text-center" style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
              <div className="w-14 h-14 rounded-2xl bg-neutral-100 flex items-center justify-center mb-4">
                <Shirt size={24} className="text-neutral-300" />
              </div>
              <p className="text-sm font-medium text-neutral-900">衣橱还是空的</p>
              <p className="text-xs text-neutral-400 mt-1">添加衣物后，AI 将为你生成专属穿搭</p>
              <Button
                radius="full" size="sm"
                className="mt-5 bg-neutral-900 text-white text-xs"
                endContent={<ArrowRight size={12} />}
                onPress={() => navigate("/wardrobe")}
              >
                前往衣橱添加服装
              </Button>
            </div>
          ) : (
          /* ── AI 推荐 ── */
          <section className="grid lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <PickCard
                icon={<PickCardIconBadge Icon={Sparkles} dark />}
                title="AI · 今日精选"
                badge="衣橱穿搭"
                headerGradient="from-[#1a1a2e] via-[#2d2d44] to-[#1e1e32]"
                headerTextColor="text-white"
                reason={outfit?.reason}
                items={outfit?.items}
                loading={loading}
                showPrice={false}
                onItemClick={() => navigate("/wardrobe")}
                footer={
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={openFlatlayFromAI}
                      disabled={!outfit?.items?.length}
                      className="flex items-center justify-center gap-1.5 text-xs font-medium py-2.5 rounded-full border border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400 transition-colors disabled:opacity-40"
                    >
                      <Layers size={12} />
                      杂志画布拼贴
                    </button>
                    <button
                      onClick={handleSave}
                      disabled={!outfit?.items?.length || saving}
                      className="flex items-center justify-center gap-1.5 text-xs font-medium py-2.5 rounded-full bg-neutral-900 text-white hover:bg-neutral-700 transition-colors disabled:opacity-40"
                    >
                      {saving ? <Loader2 size={12} className="animate-spin" /> : <Heart size={12} />}
                      {savedFlash ? "已收藏" : "收藏这套搭配"}
                    </button>
                  </div>
                }
              />
            </div>

            <div className="bg-white rounded-2xl border border-neutral-100 p-4 flex flex-col justify-center" style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
              <Sparkles size={18} className="text-neutral-300 mb-2.5" />
              <p className="text-xs font-medium text-neutral-900 mb-1.5">想试试自己的搭配？</p>
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                AI 的推荐只是起点。切换到「自己搭」亲手组一套，AI 会点评你的组合；或者用「今日实拍」上传今天的穿着。
              </p>
            </div>
          </section>
          )
        ) : mode === "manual" ? (
          /* ── 自己搭 ── */
          <section className="grid lg:grid-cols-3 gap-4 items-start">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-neutral-100 p-4" style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-medium text-neutral-900">从衣橱挑选单品</p>
                <span className="text-[11px] text-neutral-400">已选 {picked.length} 件 · 至少 2 件</span>
              </div>
              {!wardrobeReady ? (
                <p className="text-xs text-neutral-400 py-10 text-center">加载衣橱中…</p>
              ) : wardrobe.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-xs text-neutral-400">衣橱还是空的</p>
                  <Button
                    radius="full" size="sm"
                    className="mt-4 bg-neutral-900 text-white text-xs"
                    endContent={<ArrowRight size={12} />}
                    onPress={() => navigate("/wardrobe")}
                  >
                    前往衣橱添加服装
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-4 sm:grid-cols-5 lg:grid-cols-6 gap-2.5">
                  {wardrobe.map((w) => {
                    const on = picked.includes(w.id);
                    return (
                      <button
                        key={w.id}
                        onClick={() => togglePick(w.id)}
                        className={`group relative aspect-square rounded-xl overflow-hidden border-2 transition-all ${
                          on ? "border-neutral-900" : "border-transparent hover:border-neutral-200"
                        }`}
                      >
                        <img src={w.image} alt={w.title} className="w-full h-full object-cover" />
                        {on && (
                          <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-neutral-900 text-white flex items-center justify-center animate-pop">
                            <Check size={11} />
                          </span>
                        )}
                        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent text-white text-[9px] px-1.5 pt-3 pb-1 text-left line-clamp-1">
                          {w.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="mt-4 grid grid-cols-3 gap-2">
                <Button
                  radius="full" size="sm" variant="bordered"
                  className="border-neutral-200 text-neutral-700 text-xs"
                  startContent={<Layers size={11} />}
                  isDisabled={picked.length < 2}
                  onPress={openFlatlayFromManual}
                >
                  杂志画布
                </Button>
                <Button
                  radius="full" size="sm" variant="bordered"
                  className="border-neutral-200 text-neutral-700 text-xs"
                  startContent={
                    manualSaving ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <Heart size={11} />
                    )
                  }
                  isLoading={manualSaving}
                  isDisabled={picked.length < 2}
                  onPress={handleSaveManual}
                >
                  {manualSavedFlash ? "已收藏" : "收藏这套"}
                </Button>
                <Button
                  radius="full" size="sm"
                  className="bg-neutral-900 text-white text-xs"
                  startContent={
                    critiquing ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <Sparkles size={11} />
                    )
                  }
                  isLoading={critiquing}
                  isDisabled={picked.length < 2}
                  onPress={handleCritiqueManual}
                >
                  {picked.length < 2 ? "再选一件" : "AI 点评"}
                </Button>
              </div>
              <p className="text-[10px] text-neutral-400 mt-2 text-center">
                至少选 2 件 · 收藏后可随时打开，也能发布到时尚社区
              </p>
            </div>

            <div className="space-y-4">
              {/* 选中预览 */}
              {pickedItems.length > 0 && (
                <div className="bg-white rounded-2xl border border-neutral-100 p-4" style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
                  <p className="text-[10px] text-neutral-400 tracking-[0.15em] uppercase mb-2.5">这套组合</p>
                  <div className="flex -space-x-2">
                    {pickedItems.map((w) => (
                      <img
                        key={w.id}
                        src={w.image}
                        alt={w.title}
                        title={w.title}
                        className="w-10 h-10 rounded-full border-2 border-white object-cover"
                      />
                    ))}
                  </div>
                </div>
              )}

              {critiquing ? (
                <div className="bg-white rounded-2xl border border-neutral-100 p-8 flex flex-col items-center text-neutral-400" style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
                  <Loader2 size={20} className="animate-spin" />
                  <span className="text-[10px] mt-2">AI 正在点评…</span>
                </div>
              ) : critique ? (
                <CritiqueCard critique={critique} />
              ) : (
                <div className="bg-white rounded-2xl border border-dashed border-neutral-200 p-8 flex flex-col items-center text-center" >
                  <PenLine size={20} className="text-neutral-300" />
                  <p className="text-[11px] text-neutral-400 mt-2.5 leading-relaxed px-2">
                    挑几件凑成一套，AI 会从配色、风格、层次和场合适配度给出点评
                  </p>
                </div>
              )}
            </div>
          </section>
        ) : (
          /* ── 今日实拍 ── */
          <section className="grid lg:grid-cols-3 gap-4 items-start">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-neutral-100 p-4 flex flex-col" style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
              <p className="text-xs font-medium text-neutral-900 mb-3">上传今天的全身照</p>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handlePickPhoto(f);
                  e.target.value = "";
                }}
              />
              {uploading ? (
                <div className="flex-1 min-h-[220px] rounded-xl bg-neutral-50 flex flex-col items-center justify-center text-neutral-400">
                  <Loader2 size={22} className="animate-spin" />
                  <span className="text-[10px] mt-2">上传并点评中…</span>
                </div>
              ) : photoUrl ? (
                <div
                  className="relative flex-1 min-h-[220px] rounded-xl overflow-hidden bg-neutral-50"
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f) handlePickPhoto(f);
                  }}
                >
                  <img src={photoUrl} alt="今日实拍" className="absolute inset-0 w-full h-full object-contain" />
                  {dragging && (
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm flex flex-col items-center justify-center text-white pointer-events-none">
                      <Camera size={22} />
                      <span className="text-[11px] mt-2">松手换这张</span>
                    </div>
                  )}
                  <button
                    onClick={() => {
                      setPhotoUrl("");
                      setWornCritique(null);
                    }}
                    className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/50 backdrop-blur-sm text-white flex items-center justify-center"
                  >
                    <X size={12} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => fileRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f) handlePickPhoto(f);
                  }}
                  className={`flex-1 min-h-[220px] rounded-xl border border-dashed flex flex-col items-center justify-center transition-colors ${
                    dragging
                      ? "border-neutral-900 bg-neutral-50 text-neutral-900"
                      : "border-neutral-200 text-neutral-300 hover:border-neutral-300 hover:text-neutral-400"
                  }`}
                >
                  <Camera size={22} />
                  <span className="text-[11px] mt-2.5">
                    {dragging ? "松手即可识别" : "点击上传或拍照"}
                  </span>
                  <span className="text-[10px] mt-1 text-neutral-400">
                    电脑上可直接把图片拖进来 · 正面全身照效果最好
                  </span>
                </button>
              )}
              {photoUrl && !uploading && (
                <Button
                  radius="full" size="sm" variant="bordered"
                  className="mt-3 border-neutral-200 text-neutral-500 text-xs"
                  startContent={<Camera size={11} />}
                  onPress={() => fileRef.current?.click()}
                >
                  换一张
                </Button>
              )}
            </div>

            <div>
              {uploading ? (
                <div className="bg-white rounded-2xl border border-neutral-100 p-8 flex flex-col items-center text-neutral-400" style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
                  <Loader2 size={20} className="animate-spin" />
                  <span className="text-[10px] mt-2">AI 正在点评…</span>
                </div>
              ) : wornCritique ? (
                <CritiqueCard critique={wornCritique} />
              ) : (
                <div className="bg-white rounded-2xl border border-dashed border-neutral-200 p-8 flex flex-col items-center text-center">
                  <Camera size={20} className="text-neutral-300" />
                  <p className="text-[11px] text-neutral-400 mt-2.5 leading-relaxed px-2">
                    上传你今天实际穿的照片，AI 会点评真实上身的配色、比例与场合感
                  </p>
                </div>
              )}
            </div>
          </section>
        )}
        </div>

        {/* ── 我的搭配 ── */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] text-neutral-400 tracking-[0.15em] uppercase">我的搭配</p>
            <span className="text-xs text-neutral-400">{saved.data.length} 套</span>
          </div>
          {saved.loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="aspect-[4/5] bg-neutral-100 rounded-2xl" />
                  <div className="mt-2 h-3 bg-neutral-100 rounded w-3/4" />
                </div>
              ))}
            </div>
          ) : saved.data.length === 0 ? (
            <div className="bg-white rounded-2xl border border-neutral-100 py-12 text-center" style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
              <p className="text-xs text-neutral-400">还没有收藏的搭配，点击上方「收藏这套搭配」试试</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {saved.data.map((o) => (
                <SavedOutfitCard
                  key={o.id}
                  outfit={o}
                  onOpen={() => setOpenOutfit(o)}
                  onDelete={() => saved.remove(o.id)}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* ── 收藏搭配详情 ── */}
      <SavedOutfitDrawer
        outfit={openOutfit}
        isOpen={Boolean(openOutfit)}
        onClose={() => setOpenOutfit(null)}
        onPublish={handlePublishOutfit}
        onOpenFlatlay={openFlatlayFromSaved}
      />

      {/* ── 发布到时尚社区 ── */}
      <PublishModal
        isOpen={Boolean(publishInitial)}
        initial={publishInitial}
        onClose={() => setPublishInitial(undefined)}
        onSuccess={() => {}}
      />
    </div>
  );
}

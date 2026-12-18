/**
 * SavedOutfitDrawer — 收藏搭配详情抽屉
 * 打开后可查看这套搭配的整身与单件，并可直接发布到时尚社区
 */
import { useState, useEffect } from "react";
import { X, ArrowLeft, Share2, Shirt, Layers } from "lucide-react";
import type { SavedOutfit, OutfitItem } from "@/api/types";

interface Props {
  outfit: SavedOutfit | null;
  isOpen: boolean;
  onClose: () => void;
  /** 发布到时尚社区 */
  onPublish: (outfit: SavedOutfit) => void;
  /** 用这套单品打开杂志风拼贴画布 */
  onOpenFlatlay?: (outfit: SavedOutfit) => void;
}

export default function SavedOutfitDrawer({ outfit, isOpen, onClose, onPublish, onOpenFlatlay }: Props) {
  const [active, setActive] = useState<OutfitItem | null>(null);

  // 换一套搭配 / 关闭时回到整身视图
  useEffect(() => {
    setActive(null);
  }, [outfit, isOpen]);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!outfit) return null;

  const items = outfit.items ?? [];
  const cover = outfit.imageUrl || items[0]?.image;

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={onClose}
      />
      <div
        className={`fixed z-40 bg-white flex flex-col transition-all duration-300 ease-out
          inset-x-0 bottom-0 rounded-t-3xl h-[88dvh]
          lg:inset-0 lg:h-auto lg:m-auto lg:rounded-2xl lg:w-[720px] lg:max-h-[86vh] lg:overflow-hidden
          ${
            isOpen
              ? "translate-y-0 lg:scale-100 lg:opacity-100"
              : "translate-y-full lg:translate-y-0 lg:scale-95 lg:opacity-0 pointer-events-none"
          }`}
      >
        <div className="lg:hidden flex justify-center pt-3 pb-1 shrink-0">
          <div className="w-9 h-1 rounded-full bg-neutral-200" />
        </div>

        {/* ── 单件视图 ── */}
        {active ? (
          <div className="flex flex-col flex-1 min-h-0">
            <div className="flex items-center gap-3 px-5 py-3 border-b border-neutral-100 shrink-0">
              <button
                onClick={() => setActive(null)}
                className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 transition-colors"
              >
                <ArrowLeft size={15} />
              </button>
              <span className="text-sm font-medium text-neutral-900">单件详情</span>
              <button
                onClick={onClose}
                className="ml-auto w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 transition-colors"
              >
                <X size={15} />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-5">
              <div className="rounded-2xl overflow-hidden bg-neutral-50 aspect-[3/4] max-w-[320px] mx-auto">
                <img src={active.image} alt={active.name} className="w-full h-full object-cover" />
              </div>
              <div className="max-w-[420px] mx-auto mt-4 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600">
                    {active.label}
                  </span>
                  {active.color && (
                    <span className="text-[10px] text-neutral-400">{active.color}</span>
                  )}
                </div>
                <p className="text-sm font-medium text-neutral-900">{active.name}</p>
                {active.desc && (
                  <p className="text-xs text-neutral-500 leading-relaxed">{active.desc}</p>
                )}
                {active.tags && active.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {active.tags.map((t) => (
                      <span key={t} className="text-[10px] px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* ── 整身视图 ── */
          <div className="flex flex-col flex-1 min-h-0">
            <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-100 shrink-0">
              <span className="text-sm font-medium text-neutral-900">搭配详情</span>
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 transition-colors"
              >
                <X size={15} />
              </button>
            </div>

            <div className="flex flex-col lg:flex-row flex-1 min-h-0">
              {/* 整身图 */}
              <div className="lg:w-[280px] lg:shrink-0 p-5 pb-0 lg:pb-5">
                <div className="relative rounded-2xl overflow-hidden aspect-[3/4] bg-neutral-50">
                  {cover ? (
                    <img src={cover} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Shirt size={30} className="text-neutral-300" />
                    </div>
                  )}
                </div>
              </div>

              {/* 说明 + 单品 */}
              <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 lg:py-5 lg:pl-1">
                {outfit.reason && (
                  <p className="text-xs text-neutral-600 leading-relaxed mb-4">{outfit.reason}</p>
                )}
                <p className="text-[10px] text-neutral-400 tracking-[0.15em] uppercase mb-2.5">
                  这套单品 · {items.length} 件
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {items.map((it) => (
                    <button
                      key={it.id}
                      onClick={() => setActive(it)}
                      className="group relative aspect-square rounded-xl overflow-hidden border border-neutral-100 hover:border-neutral-300 transition-colors"
                    >
                      <img src={it.image} alt={it.name} className="w-full h-full object-cover" />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent text-white text-[9px] px-1.5 pt-3 pb-1 text-left line-clamp-1">
                        {it.name}
                      </span>
                    </button>
                  ))}
                </div>
                {items.length === 0 && (
                  <p className="text-xs text-neutral-400">这套搭配没有可展示的单品</p>
                )}
              </div>
            </div>

            {/* 底部操作 */}
            <div className="shrink-0 border-t border-neutral-100 p-4 flex gap-2.5">
              {onOpenFlatlay && items.length > 0 && (
                <button
                  onClick={() => onOpenFlatlay(outfit)}
                  className="flex-1 flex items-center justify-center gap-1.5 text-sm font-medium py-3 rounded-full border border-neutral-200 text-neutral-800 hover:border-neutral-400 transition-colors"
                >
                  <Layers size={13} />
                  杂志画布拼贴
                </button>
              )}
              <button
                onClick={() => onPublish(outfit)}
                className="flex-1 flex items-center justify-center gap-1.5 text-sm font-medium py-3 rounded-full bg-neutral-900 text-white hover:bg-neutral-700 transition-colors"
              >
                <Share2 size={13} />
                发布到时尚社区
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

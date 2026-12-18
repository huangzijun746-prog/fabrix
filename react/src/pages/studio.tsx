/**
 * StudioPage — 独立拼贴画布工作台（/studio）
 * 三栏创作模式：左侧衣橱素材库（随时点选增删） + 中间 3:4 杂志画布 + 右侧属性与 AI 立体叠穿重绘
 */
import { useState, useEffect, useCallback } from "react";
import { useLocation } from "react-router-dom";
import FlatlayStudio, { type FlatlayGarment } from "@/components/wardrobe/flatlay-studio";
import PublishModal from "@/components/feed/publish-modal";
import { getWardrobeItems, saveOutfit } from "@/api/wardrobe";
import { useWeather, useSchedule, useWardrobeOutfit } from "@/hooks/use-feed";
import { toast } from "@/components/toast";
import type { WardrobeItem } from "@/api/types";

interface StudioNavState {
  items?: FlatlayGarment[];
  title?: string;
  note?: string;
}

export default function StudioPage() {
  const location = useLocation();
  const navState = (location.state as StudioNavState | null) ?? null;

  const { data: weather } = useWeather();
  const { data: schedule } = useSchedule();
  const { data: aiOutfit, loading: aiOutfitLoading } = useWardrobeOutfit({
    weather: weather ? `${weather.condition} ${weather.temp}` : undefined,
    schedule: schedule.map((e) => e.label),
  });

  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [wardrobeLoading, setWardrobeLoading] = useState(true);
  const [canvasItems, setCanvasItems] = useState<FlatlayGarment[]>(
    () => navState?.items ?? []
  );
  const [canvasTitle, setCanvasTitle] = useState<string>(
    () => navState?.title ?? "TODAY'S LOOKBOOK"
  );
  const [canvasNote, setCanvasNote] = useState<string>(
    () => navState?.note ?? ""
  );
  const [autoSeeded, setAutoSeeded] = useState(Boolean(navState?.items?.length));
  const [publishInitial, setPublishInitial] = useState<
    { images: string[]; title: string; desc: string; topics?: string[] } | undefined
  >(undefined);

  // 拉取用户全部衣橱素材
  useEffect(() => {
    setWardrobeLoading(true);
    getWardrobeItems("all")
      .then(setWardrobe)
      .catch(() => setWardrobe([]))
      .finally(() => setWardrobeLoading(false));
  }, []);

  // 如果是从 /outfit 带参数跳转进来，同步覆盖画布单品
  useEffect(() => {
    if (navState?.items && navState.items.length > 0) {
      setCanvasItems(navState.items);
      setCanvasTitle(navState.title ?? "TODAY'S LOOKBOOK");
      setCanvasNote(navState.note ?? "");
      setAutoSeeded(true);
    }
  }, [navState]);

  // 直接从菜单栏点进 /studio 且画布为空时，若今日 AI 推荐已就绪则自动载入，减少冷启动空白
  useEffect(() => {
    if (autoSeeded || canvasItems.length > 0 || !aiOutfit?.items?.length) return;
    setCanvasItems(
      aiOutfit.items.map((it) => ({
        id: it.id,
        name: it.name,
        image: it.image,
        category: it.category,
        label: it.label,
      }))
    );
    setCanvasTitle("TODAY'S LOOKBOOK");
    setCanvasNote(aiOutfit.reason || "");
    setAutoSeeded(true);
  }, [autoSeeded, canvasItems.length, aiOutfit]);

  const handleToggleWardrobeItem = useCallback((item: WardrobeItem) => {
    setAutoSeeded(true);
    setCanvasItems((prev) => {
      if (prev.some((g) => g.id === item.id)) {
        return prev.filter((g) => g.id !== item.id);
      }
      if (prev.length >= 8) {
        toast("画布最多同时摆放 8 件单品", "warn");
        return prev;
      }
      return [
        ...prev,
        {
          id: item.id,
          name: item.title,
          image: item.image,
          category: item.category,
          color: item.color,
        },
      ];
    });
  }, []);

  const handleRemoveGarment = useCallback((id: string) => {
    setAutoSeeded(true);
    setCanvasItems((prev) => prev.filter((g) => g.id !== id));
  }, []);

  const handleLoadAiPick = useCallback(() => {
    if (!aiOutfit?.items?.length) {
      toast("暂无今日 AI 推荐，请先在衣橱添加衣物", "warn");
      return;
    }
    setAutoSeeded(true);
    setCanvasItems(
      aiOutfit.items.map((it) => ({
        id: it.id,
        name: it.name,
        image: it.image,
        category: it.category,
        label: it.label,
      }))
    );
    setCanvasTitle("TODAY'S LOOKBOOK");
    setCanvasNote(aiOutfit.reason || "");
    toast("已载入今日 AI 推荐穿搭", "success");
  }, [aiOutfit]);

  const handleClearCanvas = useCallback(() => {
    setAutoSeeded(true);
    setCanvasItems([]);
    setCanvasNote("");
  }, []);

  const weatherBadgeText = weather
    ? `${weather.city ? weather.city + " · " : ""}${weather.condition} ${weather.temp}`
    : undefined;

  return (
    <>
      <FlatlayStudio
        mode="page"
        items={canvasItems}
        wardrobeItems={wardrobe}
        wardrobeLoading={wardrobeLoading}
        onToggleWardrobeItem={handleToggleWardrobeItem}
        onRemoveGarment={handleRemoveGarment}
        onLoadAiPick={handleLoadAiPick}
        aiPickLoading={aiOutfitLoading}
        onClearCanvas={handleClearCanvas}
        initialTitle={canvasTitle}
        initialNote={canvasNote}
        weatherText={weatherBadgeText}
        onSaveOutfit={async (posterUrl, itemIds, note) => {
          await saveOutfit({
            reason: note,
            itemIds,
            imageUrl: posterUrl,
          });
        }}
        onPublishPoster={(posterUrl, title, note) => {
          setPublishInitial({
            images: [posterUrl],
            title,
            desc: note,
            topics: ["日常OOTD"],
          });
        }}
      />

      <PublishModal
        isOpen={Boolean(publishInitial)}
        initial={publishInitial}
        onClose={() => setPublishInitial(undefined)}
        onSuccess={() => {}}
      />
    </>
  );
}

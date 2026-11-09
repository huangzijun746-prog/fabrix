/**
 * useOutfit — 搭配页数据 hook
 * 今日 AI 搭配（复用 /v1/wardrobe/ai-outfit）+ 收藏搭配列表
 */
import { useState, useEffect, useCallback } from "react";
import {
  getSavedOutfits,
  saveOutfit as apiSaveOutfit,
  deleteSavedOutfit,
} from "@/api/wardrobe";
import type { SavedOutfit } from "@/api/types";

/** 收藏搭配：加载 / 新增 / 删除 */
export function useSavedOutfits() {
  const [data, setData] = useState<SavedOutfit[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    getSavedOutfits()
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = useCallback(async (body: { reason: string; itemIds: string[]; imageUrl?: string }) => {
    const created = await apiSaveOutfit(body);
    setData((prev) => [created, ...prev]);
    return created;
  }, []);

  const remove = useCallback(async (id: string) => {
    await deleteSavedOutfit(id);
    setData((prev) => prev.filter((o) => o.id !== id));
  }, []);

  return { data, loading, refresh: load, save, remove };
}

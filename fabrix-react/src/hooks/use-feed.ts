/**
 * useFeed — Feed 页数据 hook
 * 统一管理 weather / schedule / aiPick / feedItems 的请求、缓存、加载状态
 */

import { useState, useEffect, useCallback } from "react";
import { useCacheStore } from "@/store/cache";
import { useFeedLikeStore } from "@/store/feed-like";
import {
  getWeather,
  getUpcomingSchedule,
  getFeedItems,
  createSchedule,
  updateSchedule,
  deleteSchedule,
} from "@/api/feed";
import type { CreateScheduleBody } from "@/api/feed";
import { getWardrobeAIPick } from "@/api/wardrobe";
import type { WeatherInfo, ScheduleEvent, FeedItem } from "@/api/types";

export type WardrobeOutfit = {
  reason: string;
  items: { id: string; name: string; desc: string; price: number; image: string; category: string; label: string }[];
  generatedAt: string;
};

const TTL = {
  weather: 60 * 60 * 1000, //  1 hr
  schedule: 5 * 60 * 1000, //  5 min
  feedItems: 2 * 60 * 1000, //  2 min
  wardrobeOutfit: 15 * 60 * 1000, // 15 min
};

const KEYS = {
  weather: "feed:weather",
  schedule: "feed:schedule",
  feedItems: (tab: number) => `feed:items:tab${tab}`,
  wardrobeOutfit: "feed:wardrobeOutfit",
};

// ── Weather ───────────────────────────────────────────────────
export function useWeather() {
  const cache = useCacheStore();
  const [data, setData] = useState<WeatherInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchWeather = (coords?: { lat: number; lng: number }) => {
      setLoading(true);
      getWeather(coords)
        .then((res) => {
          if (cancelled) return;
          // 用坐标精度作为 cache key 后缀，避免位置切换时命中旧缓存
          cache.set(KEYS.weather, res, TTL.weather);
          setData(res);
        })
        .catch((e) => { if (!cancelled) setError(e); })
        .finally(() => { if (!cancelled) setLoading(false); });
    };

    // 尝试使用浏览器 Geolocation 获取真实经纬度
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!cancelled) {
            fetchWeather({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          }
        },
        () => {
          // 定位失败/被拒绝，回退到 IP 定位
          if (!cancelled) fetchWeather();
        },
        { timeout: 8000, maximumAge: 5 * 60 * 1000, enableHighAccuracy: false },
      );
    } else {
      fetchWeather();
    }

    return () => { cancelled = true; };
  }, []);

  return { data, loading, error };
}

// ── Schedule ──────────────────────────────────────────────────
/** 近期日程：数据是「今天及以后」；只要今天的场景请自行按 date === localToday() 过滤 */
export function useSchedule() {
  const cache = useCacheStore();
  const [data, setData] = useState<ScheduleEvent[]>(
    () => cache.get<ScheduleEvent[]>(KEYS.schedule) ?? []
  );
  const [loading, setLoading] = useState(data.length === 0);

  const refetch = useCallback(() => {
    setLoading(true);
    getUpcomingSchedule()
      .then((res) => {
        cache.set(KEYS.schedule, res, TTL.schedule);
        setData(res);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (data.length > 0) return;
    refetch();
  }, []);

  const add = useCallback(async (body: CreateScheduleBody) => {
    await createSchedule(body);
    cache.invalidate(KEYS.schedule);
    refetch();
  }, [refetch]);

  const update = useCallback(async (id: string, body: Partial<CreateScheduleBody>) => {
    await updateSchedule(id, body);
    cache.invalidate(KEYS.schedule);
    refetch();
  }, [refetch]);

  const remove = useCallback(async (id: string) => {
    await deleteSchedule(id);
    cache.invalidate(KEYS.schedule);
    refetch();
  }, [refetch]);

  return { data, loading, refetch, add, update, remove };
}

// ── Wardrobe AI Outfit ───────────────────────────────────────
export function useWardrobeOutfit(ctx?: { weather?: string; schedule?: string[] }) {
  const cache = useCacheStore();
  const [data, setData] = useState<WardrobeOutfit | null>(
    () => cache.get<WardrobeOutfit>(KEYS.wardrobeOutfit)
  );
  const [loading, setLoading] = useState(!data);
  const [empty, setEmpty] = useState(false);

  const fetch = useCallback((refresh = false) => {
    if (!refresh && data) return;
    setLoading(true);
    setEmpty(false);
    getWardrobeAIPick({ ...ctx, force: refresh })
      .then((res) => {
        if (!res.items || res.items.length === 0) {
          setEmpty(true);
        } else {
          cache.set(KEYS.wardrobeOutfit, res, TTL.wardrobeOutfit);
          setData(res);
        }
      })
      .catch(() => setEmpty(true))
      .finally(() => setLoading(false));
  }, [data]);

  useEffect(() => { fetch(false); }, []);

  const refresh = useCallback(() => {
    cache.invalidate(KEYS.wardrobeOutfit);
    setData(null);
    fetch(true);
  }, [fetch]);

  return { data, loading, empty, refresh };
}

// ── Feed items ────────────────────────────────────────────────
export function useFeedItems(tab: number) {
  const cache = useCacheStore();
  const likeStore = useFeedLikeStore();
  const key = KEYS.feedItems(tab);
  const [data, setData] = useState<FeedItem[]>(
    () => cache.get<FeedItem[]>(key) ?? []
  );
  const [loading, setLoading] = useState(data.length === 0);
  const [error, setError] = useState<Error | null>(null);
  const [hasMore, setHasMore] = useState(false);

  const load = useCallback((invalidate = false) => {
    if (invalidate) cache.invalidate(key);
    setLoading(true);
    setError(null);
    getFeedItems({ tab: String(tab) })
      .then((res) => {
        cache.set(key, res.items, TTL.feedItems);
        setData(res.items);
        setHasMore(res.hasMore);
        likeStore.seedMany(res.items);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, [tab]);

  useEffect(() => {
    load(data.length > 0);
  }, [tab]);

  const refresh = useCallback(() => load(true), [load]);

  return { data, loading, error, hasMore, refresh };
}

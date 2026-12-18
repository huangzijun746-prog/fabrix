/**
 * useFeed — Feed 页数据 hook
 * 统一管理 weather / schedule / aiPick / feedItems 的请求、缓存、加载状态
 */

import { useState, useEffect, useCallback, useRef } from "react";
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
  feedItems: (tab: string, keyword = "") => `feed:items:${tab}:${keyword}`,
  wardrobeOutfit: "feed:wardrobeOutfit",
};

const FEED_PAGE_SIZE = 12;

interface CachedFeedList {
  items: FeedItem[];
  page: number;
  total: number;
  hasMore: boolean;
}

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
    cache.invalidate(KEYS.wardrobeOutfit);
    refetch();
  }, [refetch]);

  const update = useCallback(async (id: string, body: Partial<CreateScheduleBody>) => {
    await updateSchedule(id, body);
    cache.invalidate(KEYS.schedule);
    cache.invalidate(KEYS.wardrobeOutfit);
    refetch();
  }, [refetch]);

  const remove = useCallback(async (id: string) => {
    await deleteSchedule(id);
    cache.invalidate(KEYS.schedule);
    cache.invalidate(KEYS.wardrobeOutfit);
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

  // ctx 用 ref 存最新值：天气/日程是异步加载的，首次渲染时还是空，
  // refresh（换一套）要读最新值而不是陈旧闭包。
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  // 天气/日程是否已就位（undefined 表示调用方没传，视为永远就绪）
  const ctxReady = ctx === undefined || ctx.weather !== undefined;

  // 只在 ctx 就绪时自动发一次初始请求；force（换一套）后不再自动重发，
  // 否则初始 effect 会在 setData 触发 fetch 重建后再发一次非 force 请求，
  // 命中刚写入的缓存，把「换一套」的结果又盖回旧推荐。
  const initialFetched = useRef(false);

  const fetch = useCallback((refresh = false) => {
    if (!refresh && data) return;
    setLoading(true);
    setEmpty(false);
    getWardrobeAIPick({ ...ctxRef.current, force: refresh })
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

  // 等 ctx 就绪（天气加载完）才发首次请求，避免用空天气生成并被
  // 后端当日缓存占住；之后 ctx 变化不自动重拉（点「换一套」force 重新生成）。
  useEffect(() => {
    if (!ctxReady || initialFetched.current) return;
    initialFetched.current = true;
    fetch(false);
  }, [ctxReady, fetch]);

  const refresh = useCallback(() => {
    cache.invalidate(KEYS.wardrobeOutfit);
    setData(null);
    fetch(true);
  }, [fetch]);

  return { data, loading, empty, refresh };
}

// ── Feed items ────────────────────────────────────────────────
export function useFeedItems(tab: string, keyword = "") {
  const cache = useCacheStore();
  const likeStore = useFeedLikeStore();
  const normalizedKw = keyword.trim();
  const key = KEYS.feedItems(tab, normalizedKw);

  const initialCached = cache.get<CachedFeedList>(key);
  const [data, setData] = useState<FeedItem[]>(() => initialCached?.items ?? []);
  const [page, setPage] = useState<number>(() => initialCached?.page ?? 1);
  const [total, setTotal] = useState<number>(() => initialCached?.total ?? 0);
  const [hasMore, setHasMore] = useState<boolean>(() => initialCached?.hasMore ?? false);
  const [loading, setLoading] = useState(!initialCached);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const reqSeqRef = useRef(0);
  const stateRef = useRef({ data, page, hasMore, loading, loadingMore });
  stateRef.current = { data, page, hasMore, loading, loadingMore };

  const loadFirstPage = useCallback(
    (invalidateMode: "none" | "current" | "all" = "none") => {
      if (invalidateMode === "all") {
        cache.invalidatePrefix("feed:items:");
      } else if (invalidateMode === "current") {
        cache.invalidate(key);
      } else {
        const hit = cache.get<CachedFeedList>(key);
        if (hit) {
          setData(hit.items);
          setPage(hit.page);
          setTotal(hit.total);
          setHasMore(hit.hasMore);
          setLoading(false);
          setLoadingMore(false);
          setError(null);
          likeStore.seedMany(hit.items);
          return;
        }
      }

      const seq = ++reqSeqRef.current;
      setLoading(true);
      setLoadingMore(false);
      setError(null);

      getFeedItems({
        page: 1,
        pageSize: FEED_PAGE_SIZE,
        tab,
        ...(normalizedKw ? { keyword: normalizedKw } : {}),
      })
        .then((res) => {
          const entry: CachedFeedList = {
            items: res.items,
            page: 1,
            total: res.total,
            hasMore: res.hasMore,
          };
          cache.set(key, entry, TTL.feedItems);
          likeStore.seedMany(res.items);
          if (seq !== reqSeqRef.current) return;
          setData(res.items);
          setPage(1);
          setTotal(res.total);
          setHasMore(res.hasMore);
        })
        .catch((err) => {
          if (seq === reqSeqRef.current) setError(err);
        })
        .finally(() => {
          if (seq === reqSeqRef.current) setLoading(false);
        });
    },
    [key, tab, normalizedKw],
  );

  useEffect(() => {
    loadFirstPage("none");
  }, [loadFirstPage]);

  const loadMore = useCallback(() => {
    const cur = stateRef.current;
    if (cur.loading || cur.loadingMore || !cur.hasMore) return;

    const nextPage = cur.page + 1;
    const seq = reqSeqRef.current;
    setLoadingMore(true);

    getFeedItems({
      page: nextPage,
      pageSize: FEED_PAGE_SIZE,
      tab,
      ...(normalizedKw ? { keyword: normalizedKw } : {}),
    })
      .then((res) => {
        if (seq !== reqSeqRef.current) return;
        const existingIds = new Set(cur.data.map((i) => i.id));
        const appended = res.items.filter((i) => !existingIds.has(i.id));
        const merged = [...cur.data, ...appended];
        const entry: CachedFeedList = {
          items: merged,
          page: nextPage,
          total: res.total,
          hasMore: res.hasMore,
        };
        cache.set(key, entry, TTL.feedItems);
        likeStore.seedMany(res.items);
        setData(merged);
        setPage(nextPage);
        setTotal(res.total);
        setHasMore(res.hasMore);
      })
      .catch((err) => {
        if (seq === reqSeqRef.current) setError(err);
      })
      .finally(() => {
        if (seq === reqSeqRef.current) setLoadingMore(false);
      });
  }, [key, tab, normalizedKw]);

  const refresh = useCallback(
    (invalidateAll = false) => loadFirstPage(invalidateAll ? "all" : "current"),
    [loadFirstPage],
  );

  return { data, total, loading, loadingMore, error, hasMore, loadMore, refresh };
}

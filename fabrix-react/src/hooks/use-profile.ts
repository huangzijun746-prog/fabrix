import { useState, useEffect, useCallback } from 'react';
import { getMyStats, type UserStats } from '@/api/user';
import { getCollectedPosts } from '@/api/feed';
import { useAuthStore } from '@/store/auth';

export interface ProfileData {
  stats: UserStats | null;
  collectCount: number;
  loading: boolean;
  refreshStats: () => Promise<void>;
}

export function useProfile(): ProfileData {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [collectCount, setCollectCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const refreshStats = useCallback(async () => {
    try {
      const s = await getMyStats();
      setStats(s);
    } catch { /* handled by global error */ }
  }, []);

  const refreshCollects = useCallback(async () => {
    try {
      const list = await getCollectedPosts();
      setCollectCount(list.length);
    } catch { /* handled */ }
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    setLoading(true);
    Promise.all([refreshStats(), refreshCollects()]).finally(() => setLoading(false));
  }, [isLoggedIn]);

  return { stats, collectCount, loading, refreshStats };
}

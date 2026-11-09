import { api } from '@/lib/http';
import type { AuthUser } from '@/store/auth';

export interface UserStats {
  wardrobeCount: number;
  followerCount: number;
  followingCount: number;
  totalLikes: number;
  postCount: number;
}

export async function getMyStats(): Promise<UserStats> {
  return api.get<UserStats>('/v1/users/me/stats');
}

export async function updateProfile(patch: {
  nickname?: string;
  avatar?: string;
  bio?: string;
  height?: number;
  weight?: number;
  bust?: number;
  waist?: number;
  hip?: number;
}): Promise<AuthUser> {
  return api.patch<AuthUser>('/v1/users/me', patch);
}

export interface FollowUser {
  id: string;
  nickname: string | null;
  avatar: string | null;
  bio: string | null;
}

export async function getMyFollowing(): Promise<FollowUser[]> {
  return api.get<FollowUser[]>('/v1/users/me/following');
}

export async function getMyFollowers(): Promise<FollowUser[]> {
  return api.get<FollowUser[]>('/v1/users/me/followers');
}

export async function uploadAvatar(file: File): Promise<string> {
  const API_BASE = import.meta.env.VITE_API_BASE ?? '/api/v1';
  const form = new FormData();
  form.append('file', file);

  const token = (() => {
    try {
      const raw = localStorage.getItem('fabrix-auth');
      if (!raw) return null;
      return (JSON.parse(raw) as { state?: { token?: string } })?.state?.token ?? null;
    } catch { return null; }
  })();

  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}/v1/upload/image`, {
    method: 'POST',
    headers,
    body: form,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: '上传失败' }));
    throw new Error((err as any).message ?? '上传失败');
  }

  const json = (await res.json()) as { data?: { url: string } };
  return json.data?.url ?? '';
}

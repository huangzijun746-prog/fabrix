import { api } from '@/lib/http';
import type {
  WeatherInfo, ScheduleEvent,
  FeedItem, FeedComment, PaginatedResponse, PaginationParams,
} from './types';

export async function getWeather(coords?: { lat: number; lng: number }): Promise<WeatherInfo> {
  const params = new URLSearchParams();
  if (coords) {
    params.set('lat', coords.lat.toFixed(6));
    params.set('lng', coords.lng.toFixed(6));
  }
  const qs = params.toString();
  return api.get<WeatherInfo>(`/v1/feed/weather${qs ? '?' + qs : ''}`);
}

/**
 * 近期日程：后端返回「今天及以后」的日程，不是仅今天。
 * 只想要今天的，按 `date === localToday()` 过滤。
 */
export async function getUpcomingSchedule(): Promise<ScheduleEvent[]> {
  return api.get<ScheduleEvent[]>('/v1/feed/schedule');
}

export interface CreateScheduleBody {
  title: string;
  date: string;
  startTime?: string;
  endTime?: string;
  type?: 'work' | 'social' | 'personal';
  note?: string;
}

export async function createSchedule(body: CreateScheduleBody): Promise<ScheduleEvent> {
  return api.post<ScheduleEvent>('/v1/feed/schedule', body);
}

export async function updateSchedule(id: string, body: Partial<CreateScheduleBody>): Promise<ScheduleEvent> {
  return api.put<ScheduleEvent>(`/v1/feed/schedule/${id}`, body);
}

export async function deleteSchedule(id: string): Promise<void> {
  await api.delete(`/v1/feed/schedule/${id}`);
}

export async function getFeedItems(
  params?: PaginationParams & { tab?: string; keyword?: string },
): Promise<PaginatedResponse<FeedItem>> {
  const query = new URLSearchParams();
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v != null) query.set(k, String(v));
    });
  }
  const qs = query.toString();
  return api.get<PaginatedResponse<FeedItem>>(`/v1/feed/items${qs ? '?' + qs : ''}`);
}

export async function recordFeedView(id: string): Promise<void> {
  await api.post(`/v1/feed/items/${id}/view`);
}

export async function getFeedDetail(id: string): Promise<FeedItem & { liked: boolean }> {
  return api.get<FeedItem & { liked: boolean }>(`/v1/feed/items/${id}`);
}

export async function toggleLikeFeedItem(id: string): Promise<{ liked: boolean; likes: number }> {
  return api.post<{ liked: boolean; likes: number }>(`/v1/feed/items/${id}/like`);
}

export async function getFeedComments(
  id: string,
  params?: PaginationParams,
): Promise<PaginatedResponse<FeedComment>> {
  const query = new URLSearchParams();
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v != null) query.set(k, String(v));
    });
  }
  const qs = query.toString();
  return api.get<PaginatedResponse<FeedComment>>(`/v1/feed/items/${id}/comments${qs ? '?' + qs : ''}`);
}

export async function postFeedComment(
  id: string,
  content: string,
  parentId?: string,
  replyToId?: string,
): Promise<FeedComment> {
  return api.post<FeedComment>(`/v1/feed/items/${id}/comments`, { content, parentId, replyToId });
}

export async function getFeedCommentReplies(commentId: string): Promise<FeedComment[]> {
  return api.get<FeedComment[]>(`/v1/feed/comments/${commentId}/replies`);
}

export async function toggleLikeFeedComment(commentId: string): Promise<{ liked: boolean; likes: number }> {
  return api.post<{ liked: boolean; likes: number }>(`/v1/feed/comments/${commentId}/like`);
}

export async function toggleCollectFeedItem(id: string): Promise<{ collected: boolean; collects: number }> {
  return api.post<{ collected: boolean; collects: number }>(`/v1/feed/items/${id}/collect`);
}

export async function getCollectedPosts(): Promise<FeedItem[]> {
  return api.get<FeedItem[]>('/v1/feed/collections');
}

export async function getUserProfile(userId: string): Promise<import('./types').UserProfileResponse> {
  return api.get(`/v1/users/${userId}/profile`);
}

export async function toggleFollowUser(userId: string): Promise<{ followed: boolean }> {
  return api.post(`/v1/users/${userId}/follow`);
}

export async function postFeedItem(data: {
  images: string[];
  title: string;
  desc?: string;
  topics?: string[];
  tag?: string;
}): Promise<FeedItem> {
  return api.post<FeedItem>('/v1/feed/items', {
    ...data,
    image: data.images[0], // 默认主图取图片集第一张
  });
}

// ── 用户帖子管理 ─────────────────────────────────────────────────

export interface MyPostItem {
  id: string;
  image: string;
  images: string[];
  tag: string;
  title: string;
  desc: string | null;
  topics: string[];
  likes: number;
  comments: number;
  collects: number;
  views: number;
  hidden: boolean;
  isDeleted: boolean;
  publishedAt: string;
}

export interface MyPostsResponse {
  items: MyPostItem[];
  totalLikes: number;
  totalViews: number;
}

export async function getMyPosts(): Promise<MyPostsResponse> {
  return api.get<MyPostsResponse>('/v1/feed/my-posts');
}

export async function deleteFeedItem(id: string): Promise<void> {
  await api.delete(`/v1/feed/items/${id}`);
}

export async function toggleHideFeedItem(id: string): Promise<{ hidden: boolean }> {
  return api.patch<{ hidden: boolean }>(`/v1/feed/items/${id}/hide`);
}

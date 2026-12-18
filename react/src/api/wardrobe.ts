/**
 * Wardrobe API
 */
import { api } from '@/lib/http';
import type { WardrobeItem, WardrobeCategory, StyleVector, AIAnalysis, SavedOutfit } from '@/api/types';

/** 获取衣橱列表 */
export async function getWardrobeItems(category?: WardrobeCategory): Promise<WardrobeItem[]> {
  const qs = category && category !== 'all' ? `?category=${category}` : '';
  return api.get<WardrobeItem[]>(`/v1/wardrobe/items${qs}`);
}

/** 更新衣物信息（支持去背景后替换图片） */
export async function updateWardrobeItem(
  id: string,
  patch: Partial<Pick<WardrobeItem, 'image' | 'title' | 'desc' | 'tags' | 'vector'>>
): Promise<WardrobeItem> {
  return api.patch<WardrobeItem>(`/v1/wardrobe/items/${id}`, patch);
}

/** AI 识图分析结果 */
export interface AIRecognizeResult {
  title: string;
  desc: string;
  category: string;
  color: string;
  tags: string[];
  vector: StyleVector;
  analysis: AIAnalysis;
}

/** AI 识图生成标题/简介/向量/分析 */
export async function aiRecognizeItem(imageUrl: string): Promise<AIRecognizeResult> {
  return api.post<AIRecognizeResult>(
    '/v1/wardrobe/ai-recognize',
    { imageUrl }
  );
}

/** 删除衣物 */
export async function deleteWardrobeItem(id: string): Promise<void> {
  await api.delete(`/v1/wardrobe/items/${id}`);
}

/** AI 穿搭点评结果 */
export interface OutfitCritique {
  score: number;
  verdict: string;
  highlights: string[];
  issues: string[];
  occasion: string;
  advice: string;
}

/** 「自己搭」点评：点评用户挑选的这几件单品组成的搭配 */
export async function critiqueOutfit(itemIds: string[]): Promise<OutfitCritique> {
  return api.post<OutfitCritique>('/v1/wardrobe/critique', { itemIds });
}

/** 「今日实拍」点评：点评用户上传的全身照 */
export async function critiqueWornLook(photoUrl: string): Promise<OutfitCritique> {
  return api.post<OutfitCritique>('/v1/wardrobe/critique-worn', { photoUrl });
}

/** 从衣橱生成今日 AI 搭配 */
export async function getWardrobeAIPick(ctx?: {
  weather?: string;
  schedule?: string[];
  force?: boolean;
}): Promise<{
  reason: string;
  items: { id: string; name: string; desc: string; price: number; image: string; category: string; label: string }[];
  generatedAt: string;
}> {
  return api.post<{ reason: string; items: any[]; generatedAt: string }>(
    '/v1/wardrobe/ai-outfit',
    ctx ?? {}
  );
}

/** 收藏的搭配 */
export async function getSavedOutfits(): Promise<SavedOutfit[]> {
  return api.get<SavedOutfit[]>('/v1/wardrobe/outfits');
}

/** 收藏一套搭配 */
export async function saveOutfit(body: {
  reason: string;
  itemIds: string[];
  imageUrl?: string;
}): Promise<SavedOutfit> {
  return api.post<SavedOutfit>('/v1/wardrobe/outfits', body);
}

/** 删除收藏的搭配 */
export async function deleteSavedOutfit(id: string): Promise<void> {
  await api.delete(`/v1/wardrobe/outfits/${id}`);
}

/** 新增衣物 */
export async function addWardrobeItem(
  item: Omit<WardrobeItem, 'id' | 'createdAt'>
): Promise<WardrobeItem> {
  return api.post<WardrobeItem>('/v1/wardrobe/items', item);
}

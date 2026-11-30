/**
 * Shared API types — 所有模块共用的类型定义
 */

// ── Pagination ────────────────────────────────────────────────
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface PaginationParams {
  page?: number;
  pageSize?: number;
}

// ── Wardrobe ──────────────────────────────────────────────────
export type WardrobeCategory = "all" | "tops" | "bottoms" | "outerwear" | "dresses" | "shoes" | "accessories";

/** 风格向量：每个维度 0~100 */
export interface StyleVector {
  /** 正式 ↔ 休闲 */
  formal: number;
  /** 极简 ↔ 繁复 */
  minimal: number;
  /** 街头 ↔ 优雅 */
  street: number;
  /** 经典 ↔ 前卫 */
  classic: number;
  /** 冷色 ↔ 暖色 */
  cool: number;
}

export interface AIAnalysis {
  style_identity?: string;
  visual_elements?: string;
  structure_details?: string;
  fashion_analysis?: string;
  matching_advice?: string;
}

export interface WardrobeItem {
  id: string;
  image: string;
  title: string;
  desc?: string;
  category: WardrobeCategory;
  color?: string;
  brand?: string;
  purchasedAt?: string;   // ISO date
  tags: string[];         // AI/手动标签
  vector: StyleVector;    // 风格向量
  aiGenerated: boolean;   // 是否 AI 识图生成
  aiAnalysis?: AIAnalysis; // AI 分析结构化数据
  createdAt: string;
}

// ── Outfit（AI 搭配）──────────────────────────────────────────
/** 搭配中的单件单品（由衣橱单品映射而来） */
export interface OutfitItem {
  id: string;
  name: string;
  desc: string;
  price: number;
  image: string;
  category: string;
  /** 穿搭角色标签，如「外套」「上衣」 */
  label: string;
  /** 主色，用于生图提示词 */
  color?: string;
  /** 风格标签，用于生图提示词 */
  tags?: string[];
}

/** 一次 AI 搭配结果 */
export interface Outfit {
  reason: string;
  items: OutfitItem[];
  generatedAt: string;
}

/** 收藏的搭配 */
export interface SavedOutfit extends Omit<Outfit, "generatedAt"> {
  id: string;
  userId?: string;
  imageUrl?: string;
  itemIds?: string[];
  createdAt: string;
}

// ── Feed ──────────────────────────────────────────────────────
export interface WeatherInfo {
  temp: string;
  condition: string;
  city: string;
  humidity: string;
  wind: string;
}

export interface ScheduleEvent {
  id: string;
  date?: string;
  time: string;
  label: string;
  type: "work" | "social" | "personal";
}

export interface FeedAuthor {
  id: string;
  name: string;
  avatar: string;
  followers?: number;
  followed?: boolean;
}

export interface FeedItem {
  id: string;
  /** 主图（必须） */
  image: string;
  /** 多图（可选，详情用） */
  images?: string[];
  tag: "AI 生成" | "AI 风格迁移" | "社区穿搭";
  title: string;
  desc?: string;
  /** 关联标签 */
  topics?: string[];
  author: FeedAuthor;
  likes: number;
  liked?: boolean;
  collected?: boolean;
  comments: number;
  collects: number;
  /** 发布时间 ISO string */
  publishedAt: string;
  /** 浏览量 */
  views: number;
  /** 是否隐藏（仅作者可见） */
  hidden?: boolean;
  /** 是否已删除 */
  isDeleted?: boolean;
}

export interface UserProfile {
  id: string;
  nickname: string;
  avatar: string;
  bio: string | null;
  createdAt: string;
  followerCount: number;
  followingCount: number;
  totalLikes: number;
  followed: boolean;
}

export interface UserProfileResponse {
  user: UserProfile;
  posts: FeedItem[];
}

export interface Comment {
  id: string;
  parentId: string | null;
  replyToName: string | null;
  content: string;
  likes: number;
  liked: boolean;
  replyCount: number;
  createdAt: string;
  user: {
    id: string;
    name: string;
    avatar: string;
  };
}

export type FeedComment = Comment;

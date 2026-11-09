import { useState, useEffect, useCallback } from "react";
import { getFeedDetail, getFeedComments, getFeedItems, toggleLikeFeedItem, toggleCollectFeedItem, toggleFollowUser } from "@/api/feed";
import { useFeedLikeStore } from "@/store/feed-like";
import type { FeedItem, FeedComment } from "@/api/types";

export function useFeedDetail(id: string | undefined) {
  const [detail, setDetail] = useState<(FeedItem & { liked: boolean }) | null>(null);
  const [comments, setComments] = useState<FeedComment[]>([]);
  const [commentTotal, setCommentTotal] = useState(0);
  const [related, setRelated] = useState<FeedItem[]>([]);
  const [collected, setCollected] = useState(false);
  const [collects, setCollects] = useState(0);
  const [followed, setFollowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const likeStore = useFeedLikeStore();

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(false);
    Promise.all([getFeedDetail(id), getFeedComments(id), getFeedItems({ pageSize: 6 })])
      .then(([item, res, feed]) => {
        setDetail(item);
        likeStore.sync(id, item.liked, item.likes);
        setCollected(!!item.collected);
        setCollects(item.collects);
        setFollowed(!!item.author.followed);
        setComments(res.items);
        setCommentTotal(res.total);
        setRelated(feed.items.filter((f) => f.id !== id).slice(0, 5));
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [id]);

  const likeState = likeStore.get(id ?? "");
  const liked = likeState?.liked ?? detail?.liked ?? false;
  const likes = likeState?.likes ?? detail?.likes ?? 0;

  const toggleLike = useCallback(async () => {
    if (!id) return;
    const prev = { liked, likes };
    likeStore.toggle(id);
    try {
      const res = await toggleLikeFeedItem(id);
      likeStore.sync(id, res.liked, res.likes);
    } catch {
      likeStore.sync(id, prev.liked, prev.likes);
    }
  }, [id, liked, likes, likeStore]);

  const toggleFollow = useCallback(async () => {
    if (!detail) return;
    const prev = followed;
    setFollowed(!prev);
    try {
      const res = await toggleFollowUser(detail.author.id);
      setFollowed(res.followed);
    } catch {
      setFollowed(prev);
    }
  }, [detail, followed]);

  const toggleCollect = useCallback(async () => {
    if (!id) return;
    const prev = { collected, collects };
    setCollected(!collected);
    setCollects(collects + (collected ? -1 : 1));
    try {
      const res = await toggleCollectFeedItem(id);
      setCollected(res.collected);
      setCollects(res.collects);
    } catch {
      setCollected(prev.collected);
      setCollects(prev.collects);
    }
  }, [id, collected, collects]);

  const handleCommentAdded = useCallback((comment: FeedComment, rootId?: string) => {
    if (rootId) {
      setComments((prev) =>
        prev.map((c) => c.id === rootId ? { ...c, replyCount: c.replyCount + 1 } : c)
      );
    } else {
      setComments((prev) => [comment, ...prev]);
    }
    setCommentTotal((n) => n + 1);
  }, []);

  return {
    detail,
    liked,
    likes,
    comments,
    commentTotal,
    related,
    loading,
    error,
    collected,
    collects,
    followed,
    toggleLike,
    toggleCollect,
    toggleFollow,
    handleCommentAdded,
  };
}

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bookmark, Heart } from 'lucide-react';
import { getCollectedPosts, toggleCollectFeedItem } from '@/api/feed';
import { formatCount, timeAgo } from '@/lib/format';
import type { FeedItem } from '@/api/types';

function CollectCard({ item, onRemove }: { item: FeedItem; onRemove: () => void }) {
  const navigate = useNavigate();

  return (
    <div
      className="bg-white rounded-2xl border border-neutral-100 overflow-hidden hover:border-neutral-200 transition-colors"
      style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}
    >
      <div className="flex gap-3 p-3">
        <button
          onClick={() => navigate(`/feed/${item.id}`)}
          className="w-24 h-28 rounded-xl overflow-hidden bg-neutral-100 shrink-0"
        >
          <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
        </button>

        <div className="flex-1 min-w-0 flex flex-col">
          <button onClick={() => navigate(`/feed/${item.id}`)} className="text-left">
            <p className="text-sm font-medium text-neutral-900 line-clamp-2">{item.title}</p>
          </button>

          <div className="flex items-center gap-2 mt-1">
            <div className="w-5 h-5 rounded-full bg-neutral-100 overflow-hidden shrink-0">
              {item.author.avatar ? (
                <img src={item.author.avatar} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="w-full h-full flex items-center justify-center text-[8px] text-neutral-400">{item.author.name[0]}</span>
              )}
            </div>
            <span className="text-[10px] text-neutral-400 truncate">{item.author.name}</span>
            <span className="text-[10px] text-neutral-300">·</span>
            <span className="text-[10px] text-neutral-300">{timeAgo(item.publishedAt)}</span>
          </div>

          <div className="mt-auto flex items-end justify-between">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-0.5 text-[10px] text-neutral-400">
                <Heart size={10} /> {formatCount(item.likes)}
              </span>
              <span className="flex items-center gap-0.5 text-[10px] text-neutral-400">
                <Bookmark size={10} /> {formatCount(item.collects)}
              </span>
            </div>
            <button
              onClick={onRemove}
              className="text-[10px] text-neutral-400 hover:text-red-500 transition-colors px-2 py-1 rounded-full bg-neutral-50"
            >
              取消收藏
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function WishlistPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getCollectedPosts()
      .then(setItems)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleRemove = async (id: string) => {
    setItems((prev) => prev.filter((p) => p.id !== id));
    try {
      await toggleCollectFeedItem(id);
    } catch {
      const list = await getCollectedPosts();
      setItems(list);
    }
  };

  return (
    <div className="min-h-full bg-neutral-50 text-neutral-900 pb-24 lg:pb-8">
      <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-neutral-100/60">
        <div className="px-6 lg:px-8 h-14 flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="shrink-0 w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 transition-colors"
          >
            <ArrowLeft size={15} />
          </button>
          <span className="text-sm font-medium text-neutral-900">我的收藏</span>
          <span className="text-[10px] text-neutral-400">{items.length} 篇</span>
        </div>
      </div>

      <div className="px-6 lg:px-8 mt-3 space-y-2">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-neutral-100 p-3 animate-pulse">
              <div className="flex gap-3">
                <div className="w-24 h-28 rounded-xl bg-neutral-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-neutral-100 rounded w-3/4" />
                  <div className="h-3 bg-neutral-100 rounded w-1/2" />
                </div>
              </div>
            </div>
          ))
        ) : items.length === 0 ? (
          <div className="py-20 text-center">
            <Bookmark size={36} className="mx-auto text-neutral-200" />
            <p className="text-sm text-neutral-300 mt-3">还没有收藏内容</p>
            <button
              onClick={() => navigate('/feed')}
              className="mt-4 px-5 py-2 rounded-full bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-700 transition-colors"
            >
              去逛逛
            </button>
          </div>
        ) : (
          items.map((item) => (
            <CollectCard key={item.id} item={item} onRemove={() => handleRemove(item.id)} />
          ))
        )}
      </div>
    </div>
  );
}

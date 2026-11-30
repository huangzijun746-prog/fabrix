import { useNavigate } from 'react-router-dom';
import type { UserStats } from '@/api/user';
import { formatCount } from '@/lib/format';

interface Props {
  stats: UserStats | null;
  collectCount?: number;
}

export default function ProfileStats({ stats, collectCount = 0 }: Props) {
  const navigate = useNavigate();

  const items = [
    { label: '衣橱', value: stats?.wardrobeCount ?? 0, onClick: () => navigate('/wardrobe') },
    { label: '收藏', value: collectCount,               onClick: () => navigate('/wishlist') },
    { label: '关注', value: stats?.followingCount ?? 0, onClick: () => navigate('/follows?tab=following') },
    { label: '粉丝', value: stats?.followerCount ?? 0,  onClick: () => navigate('/follows?tab=followers') },
  ];

  return (
    <div className="flex gap-3 mt-4 px-6 lg:px-8">
      {items.map((s) => (
        <button
          key={s.label}
          onClick={s.onClick}
          className="flex-1 bg-neutral-50 rounded-2xl border border-neutral-100 py-3 text-center hover:border-neutral-200 transition-colors"
        >
          <p className="text-xl font-bold text-neutral-900 tabular-nums">{formatCount(s.value)}</p>
          <p className="text-[10px] text-neutral-400 mt-0.5">{s.label}</p>
        </button>
      ))}
    </div>
  );
}

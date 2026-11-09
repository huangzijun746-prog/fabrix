import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, UserX } from 'lucide-react';
import { getMyFollowing, getMyFollowers, type FollowUser } from '@/api/user';
import { toggleFollowUser } from '@/api/feed';

const TABS = [
  { key: 'following', label: '关注' },
  { key: 'followers', label: '粉丝' },
];

function UserCard({ user, showUnfollow, onUnfollow }: {
  user: FollowUser;
  showUnfollow: boolean;
  onUnfollow?: () => void;
}) {
  const navigate = useNavigate();

  return (
    <div className="flex items-center gap-3 bg-white rounded-2xl border border-neutral-100 px-4 py-3 hover:border-neutral-200 transition-colors"
      style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}
    >
      <button
        onClick={() => navigate(`/user/${user.id}`)}
        className="w-11 h-11 rounded-full bg-neutral-100 overflow-hidden flex items-center justify-center shrink-0"
      >
        {user.avatar ? (
          <img src={user.avatar} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="text-sm font-bold text-neutral-300">{(user.nickname ?? '用')[0]}</span>
        )}
      </button>
      <button onClick={() => navigate(`/user/${user.id}`)} className="flex-1 min-w-0 text-left">
        <p className="text-sm font-medium text-neutral-900 truncate">{user.nickname ?? '匿名用户'}</p>
        {user.bio && <p className="text-[10px] text-neutral-400 line-clamp-1 mt-0.5">{user.bio}</p>}
      </button>
      {showUnfollow && (
        <button
          onClick={onUnfollow}
          className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full text-[10px] font-medium bg-neutral-100 text-neutral-500 hover:bg-red-50 hover:text-red-500 transition-colors"
        >
          取消关注
        </button>
      )}
    </div>
  );
}

export default function FollowsPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initial = params.get('tab') === 'followers' ? 'followers' : 'following';
  const [tab, setTab] = useState(initial);
  const [following, setFollowing] = useState<FollowUser[]>([]);
  const [followers, setFollowers] = useState<FollowUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([getMyFollowing(), getMyFollowers()])
      .then(([fg, fr]) => { setFollowing(fg); setFollowers(fr); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleUnfollow = async (userId: string) => {
    setFollowing((prev) => prev.filter((u) => u.id !== userId));
    try {
      await toggleFollowUser(userId);
    } catch {
      const list = await getMyFollowing();
      setFollowing(list);
    }
  };

  const list = tab === 'following' ? following : followers;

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
          <div className="flex gap-4">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`text-sm font-medium pb-0.5 transition-colors ${
                  tab === t.key
                    ? 'text-neutral-900 border-b-2 border-neutral-900'
                    : 'text-neutral-400 hover:text-neutral-600'
                }`}
              >
                {t.label}
                <span className="ml-1 text-[10px] tabular-nums">
                  {t.key === 'following' ? following.length : followers.length}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="px-6 lg:px-8 mt-3 space-y-2">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-neutral-100 p-4 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-neutral-100" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-4 bg-neutral-100 rounded w-24" />
                  <div className="h-3 bg-neutral-100 rounded w-40" />
                </div>
              </div>
            </div>
          ))
        ) : list.length === 0 ? (
          <div className="py-20 text-center">
            <UserX size={36} className="mx-auto text-neutral-200" />
            <p className="text-sm text-neutral-300 mt-3">
              {tab === 'following' ? '还没有关注任何人' : '还没有粉丝'}
            </p>
          </div>
        ) : (
          list.map((u) => (
            <UserCard
              key={u.id}
              user={u}
              showUnfollow={tab === 'following'}
              onUnfollow={() => handleUnfollow(u.id)}
            />
          ))
        )}
      </div>
    </div>
  );
}

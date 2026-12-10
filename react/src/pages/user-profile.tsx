import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Flag, Heart, Grid3X3, UserCheck, UserPlus } from "lucide-react";
import { getUserProfile, toggleFollowUser } from "@/api/feed";
import { useFeedLikeStore } from "@/store/feed-like";
import { useAuthStore } from "@/store/auth";
import { formatCount } from "@/lib/format";
import type { UserProfile, FeedItem } from "@/api/types";
import ReportDialog from "@/components/report-dialog";

function SkeletonProfile() {
  return (
    <div className="min-h-full bg-neutral-50 text-neutral-900">
      <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-neutral-100/60">
        <div className="px-6 lg:px-8 h-14 flex items-center">
          <div className="w-8 h-8 rounded-full bg-neutral-100 animate-pulse" />
        </div>
      </div>
      <div className="px-6 lg:px-8 pt-8 flex flex-col items-center">
        <div className="w-20 h-20 rounded-full bg-neutral-100 animate-pulse" />
        <div className="mt-3 h-5 bg-neutral-100 rounded-full w-24 animate-pulse" />
        <div className="mt-4 flex gap-10">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <div className="h-5 w-10 bg-neutral-100 rounded animate-pulse" />
              <div className="h-3 w-8 bg-neutral-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatItem({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <span className="text-base font-semibold text-neutral-900 tabular-nums">{formatCount(value)}</span>
      <span className="text-[10px] text-neutral-400 mt-0.5">{label}</span>
    </div>
  );
}

function PostCard({ post, onClick }: { post: FeedItem; onClick: () => void }) {
  return (
    <button onClick={onClick} className="relative group overflow-hidden rounded-lg bg-neutral-100">
      <div className="aspect-[3/4]">
        <img
          src={post.image || post.images?.[0]}
          alt={post.title}
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
          loading="lazy"
        />
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      <div className="absolute bottom-0 left-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <p className="text-[10px] text-white font-medium line-clamp-1">{post.title}</p>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="flex items-center gap-0.5 text-[9px] text-white/80">
            <Heart size={9} /> {formatCount(post.likes)}
          </span>
        </div>
      </div>
    </button>
  );
}

export default function UserProfilePage() {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const likeStore = useFeedLikeStore();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    getUserProfile(userId)
      .then((res) => {
        setProfile(res.user);
        setPosts(res.posts);
        setFollowing(res.user.followed);
        setFollowerCount(res.user.followerCount);
        likeStore.seedMany(res.posts);
      })
      .catch(() => navigate("/feed", { replace: true }))
      .finally(() => setLoading(false));
  }, [userId]);

  const handleFollow = useCallback(async () => {
    if (!userId) return;
    const prev = following;
    setFollowing(!prev);
    setFollowerCount((n) => n + (prev ? -1 : 1));
    try {
      const res = await toggleFollowUser(userId);
      setFollowing(res.followed);
    } catch {
      setFollowing(prev);
      setFollowerCount((n) => n + (prev ? 1 : -1));
    }
  }, [userId, following]);

  if (loading) return <SkeletonProfile />;
  if (!profile) return null;

  const isMe = currentUser?.id === userId;

  return (
    <div className="min-h-full bg-neutral-50 text-neutral-900 pb-20 lg:pb-0">
      {/* Header */}
      <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-neutral-100/60">
        <div className="px-6 lg:px-8 h-14 flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="shrink-0 w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 transition-colors"
          >
            <ArrowLeft size={15} />
          </button>
          <span className="text-sm font-medium text-neutral-900 truncate">{profile.nickname ?? "用户"}</span>
        </div>
      </div>

      {/* Profile info */}
      <div className="px-6 lg:px-8 pt-8 pb-6 flex flex-col items-center">
        <div className="w-20 h-20 rounded-full bg-neutral-100 overflow-hidden flex items-center justify-center shrink-0">
          {profile.avatar ? (
            <img src={profile.avatar} alt="" className="w-full h-full object-cover" />
          ) : (
            <span className="text-2xl font-bold text-neutral-300">{(profile.nickname ?? "U")[0]}</span>
          )}
        </div>

        <h1 className="mt-3 text-lg font-semibold text-neutral-900">{profile.nickname ?? "匿名用户"}</h1>
        {profile.bio && (
          <p className="mt-1 text-xs text-neutral-400 max-w-xs text-center leading-relaxed">{profile.bio}</p>
        )}

        {/* Stats */}
        <div className="flex items-center gap-8 mt-5">
          <StatItem value={followerCount} label="粉丝" />
          <StatItem value={profile.followingCount} label="关注" />
          <StatItem value={profile.totalLikes} label="获赞" />
        </div>

        {/* Action buttons */}
        {!isMe && (
          <div className="mt-5 flex items-center gap-3">
            <button
              onClick={handleFollow}
              className={`flex items-center gap-1.5 px-6 py-2 rounded-full text-xs font-medium transition-all ${following
                  ? "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"
                  : "bg-neutral-900 text-white hover:bg-neutral-700"
                }`}
            >
              {following ? <><UserCheck size={13} /> 已关注</> : <><UserPlus size={13} /> 关注</>}
            </button>
            <button
              onClick={() => setReportOpen(true)}
              className="flex items-center gap-1 px-3 py-2 rounded-full text-xs text-neutral-400 hover:text-red-500 hover:bg-red-50 transition-colors"
            >
              <Flag size={13} /> 举报
            </button>
          </div>
        )}
      </div>

      <ReportDialog
        open={reportOpen}
        targetId={userId!}
        targetName={profile.nickname ?? undefined}
        targetType="user"
        onClose={() => setReportOpen(false)}
      />

      {/* Posts section */}
      <div className="px-6 lg:px-8">
        <div className="flex items-center gap-2 py-3 border-t border-neutral-100">
          <Grid3X3 size={14} className="text-neutral-400" />
          <span className="text-xs font-medium text-neutral-500">{posts.length} 篇内容</span>
        </div>

        {posts.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-neutral-300">还没有发布内容</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 pb-6">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} onClick={() => navigate(`/feed/${p.id}`)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

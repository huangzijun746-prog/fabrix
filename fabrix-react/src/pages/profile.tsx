import { useProfile } from "@/hooks/use-profile";
import {
  ProfileHeader,
  ProfileStats,
  ProfileMenu,
  BodyDataCard,
} from "@/components/profile";

function ProfileSkeleton() {
  return (
    <div className="min-h-full bg-neutral-50 animate-pulse">
      <div className="bg-white border-b border-neutral-100 px-6 pt-6 pb-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-neutral-100" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-neutral-100 rounded w-24" />
            <div className="h-3 bg-neutral-100 rounded w-32" />
          </div>
        </div>
        <div className="flex gap-3 mt-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex-1 h-16 bg-neutral-100 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { stats, collectCount, loading } = useProfile();

  if (loading) return <ProfileSkeleton />;

  return (
    <div className="min-h-full bg-neutral-50 text-neutral-900 pb-24 lg:pb-8">
      <ProfileHeader />
      <ProfileStats collectCount={collectCount} stats={stats} />
      <BodyDataCard />
      <ProfileMenu collectCount={collectCount} stats={stats} />
      <p className="text-center text-[10px] text-neutral-300 mt-6">
        衣见倾心智能穿搭平台 · 保留所有权利
      </p>
    </div>
  );
}

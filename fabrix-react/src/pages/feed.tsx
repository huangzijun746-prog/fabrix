import CameraFab from "@/components/camera-fab";
import FeedAIPick from "@/sections/feed-ai-pick";
import FeedStyleFlow from "@/sections/feed-style-flow";

export default function FeedPage() {
  return (
    <div className="bg-neutral-50 min-h-full text-neutral-900">
      <div className="px-4 pt-4 lg:px-8 lg:pt-6">
        <FeedAIPick />
        <FeedStyleFlow />
      </div>
      {/* Desktop camera FAB */}
      <div className="hidden lg:block">
        <CameraFab />
      </div>
    </div>
  );
}

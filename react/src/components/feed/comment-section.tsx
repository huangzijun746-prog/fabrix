import { CommentApiProvider, CommentSection as GenericCommentSection } from "@/components/comment";
import { postFeedComment, getFeedCommentReplies, toggleLikeFeedComment } from "@/api/feed";
import type { FeedComment } from "@/api/types";

interface Props {
  feedItemId: string;
  comments: FeedComment[];
  total: number;
  onCommentAdded: (comment: FeedComment, rootId?: string) => void;
}

const feedApis = {
  getReplies: getFeedCommentReplies,
  toggleLike: toggleLikeFeedComment,
  post: postFeedComment,
};

export default function CommentSection({ feedItemId, comments, total, onCommentAdded }: Props) {
  return (
    <CommentApiProvider value={feedApis}>
      <GenericCommentSection
        targetId={feedItemId}
        comments={comments}
        total={total}
        onCommentAdded={onCommentAdded}
      />
    </CommentApiProvider>
  );
}

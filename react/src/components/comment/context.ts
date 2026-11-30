import { createContext, useContext } from "react";
import type { Comment } from "@/api/types";

export interface CommentApis {
  getReplies: (commentId: string) => Promise<Comment[]>;
  toggleLike: (commentId: string) => Promise<{ liked: boolean; likes: number }>;
  post: (targetId: string, content: string, parentId?: string, replyToId?: string) => Promise<Comment>;
}

const CommentApiContext = createContext<CommentApis>(null!);

export const CommentApiProvider = CommentApiContext.Provider;
export const useCommentApi = () => useContext(CommentApiContext);

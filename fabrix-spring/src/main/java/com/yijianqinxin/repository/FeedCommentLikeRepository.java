package com.yijianqinxin.repository;

import com.yijianqinxin.entity.FeedCommentLike;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FeedCommentLikeRepository extends JpaRepository<FeedCommentLike, UUID> {

    Optional<FeedCommentLike> findByUserIdAndCommentId(UUID userId, UUID commentId);

    List<FeedCommentLike> findByUserIdAndCommentIdIn(UUID userId, List<UUID> commentIds);
}

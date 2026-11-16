package com.yijianqinxin.repository;

import com.yijianqinxin.entity.FeedLike;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FeedLikeRepository extends JpaRepository<FeedLike, UUID> {

    Optional<FeedLike> findByUserIdAndFeedItemId(UUID userId, UUID feedItemId);

    List<FeedLike> findByUserIdAndFeedItemIdIn(UUID userId, List<UUID> feedItemIds);
}

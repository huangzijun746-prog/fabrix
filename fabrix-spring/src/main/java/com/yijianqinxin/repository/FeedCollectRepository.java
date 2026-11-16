package com.yijianqinxin.repository;

import com.yijianqinxin.entity.FeedCollect;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FeedCollectRepository extends JpaRepository<FeedCollect, UUID> {

    Optional<FeedCollect> findByUserIdAndFeedItemId(UUID userId, UUID feedItemId);

    java.util.List<FeedCollect> findByUserIdAndFeedItemIdIn(UUID userId, java.util.List<UUID> feedItemIds);

    /** 收藏列表：按收藏时间倒序（对齐 getCollectedPosts 的 orderBy） */
    @Query("""
            select f from FeedCollect c
            join FeedItem f on f.id = c.feedItemId
            where c.userId = :uid and f.isDeleted = false
            order by c.createdAt desc
            """)
    List<Object[]> findCollectedPosts(@Param("uid") UUID uid);
}

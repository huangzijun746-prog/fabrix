package com.yijianqinxin.repository;

import com.yijianqinxin.entity.FeedItem;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FeedItemRepository extends JpaRepository<FeedItem, UUID> {

    /** 风格流列表：未删除未隐藏，分页（对齐 getFeedItems 的查询） */
    @Query("select f from FeedItem f where f.isDeleted = false and f.hidden = false order by f.publishedAt desc")
    List<FeedItem> findVisible(Pageable pageable);

    long countByIsDeletedFalseAndHiddenFalse();

    Optional<FeedItem> findById(UUID id);

    /** 我的作品：user 本人或其 studio 发的（对齐 getMyFeedItems 的 authorFilter） */
    @Query("select f from FeedItem f where (f.authorId = :uid or f.authorId = :studioId) and f.isDeleted = false order by f.publishedAt desc")
    List<FeedItem> findMyPosts(@Param("uid") UUID uid, @Param("studioId") UUID studioId);

    /** 用户主页：仅该 user 本人发的（对齐 getUserProfile 的 posts 查询） */
    List<FeedItem> findByAuthorIdAndHiddenFalseAndIsDeletedFalseOrderByPublishedAtDesc(UUID authorId);

    /** sum(likes)：JPQL 不支持 sum 直接返回 null 安全，这里由调用方兜底 */
    @Query("select coalesce(sum(f.likes), 0) from FeedItem f where (f.authorId = :uid or f.authorId = :studioId)")
    long sumLikesByAuthor(@Param("uid") UUID uid, @Param("studioId") UUID studioId);

    @Query("select coalesce(sum(f.likes), 0) from FeedItem f where f.authorId = :uid")
    long sumLikesByAuthorId(@Param("uid") UUID uid);

    long countByAuthorIdOrAuthorId(UUID a, UUID b);

    /** 点赞计数原子自增 / 回退 */
    @Modifying
    @Query("update FeedItem f set f.likes = f.likes + 1 where f.id = :id")
    void incrementLikes(@Param("id") UUID id);

    @Modifying
    @Query("update FeedItem f set f.likes = case when f.likes > 0 then f.likes - 1 else 0 end where f.id = :id")
    void decrementLikes(@Param("id") UUID id);

    @Modifying
    @Query("update FeedItem f set f.collects = f.collects + 1 where f.id = :id")
    void incrementCollects(@Param("id") UUID id);

    @Modifying
    @Query("update FeedItem f set f.collects = case when f.collects > 0 then f.collects - 1 else 0 end where f.id = :id")
    void decrementCollects(@Param("id") UUID id);

    @Modifying
    @Query("update FeedItem f set f.comments = f.comments + 1 where f.id = :id")
    void incrementComments(@Param("id") UUID id);

    /** 浏览量回写（fire-and-forget） */
    @Modifying
    @Query("update FeedItem f set f.views = coalesce(f.views, 0) + 1 where f.id = :id")
    void incrementViews(@Param("id") UUID id);
}

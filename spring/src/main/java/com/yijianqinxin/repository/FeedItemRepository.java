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

    /** 风格流频道与关键词筛选（原生 SQL，空串短路避免 null 参数类型推断问题） */
    @Query(value = "select * from feed_items f "
            + "where f.is_deleted = false and f.hidden = false "
            + "and (cast(:pattern as text) = '' "
            + "  or concat_ws(' ', f.title, coalesce(f.\"desc\", ''), coalesce(cast(f.topics as text), '')) ~* cast(:pattern as text)) "
            + "and (cast(:kw as text) = '' "
            + "  or strpos(lower(concat_ws(' ', f.title, coalesce(f.\"desc\", ''), coalesce(cast(f.topics as text), ''))), lower(cast(:kw as text))) > 0) "
            + "order by f.published_at desc limit :size offset :offset",
            nativeQuery = true)
    List<FeedItem> findVisibleFiltered(@Param("pattern") String pattern,
                                       @Param("kw") String keyword,
                                       @Param("size") int size,
                                       @Param("offset") int offset);

    @Query(value = "select count(*) from feed_items f "
            + "where f.is_deleted = false and f.hidden = false "
            + "and (cast(:pattern as text) = '' "
            + "  or concat_ws(' ', f.title, coalesce(f.\"desc\", ''), coalesce(cast(f.topics as text), '')) ~* cast(:pattern as text)) "
            + "and (cast(:kw as text) = '' "
            + "  or strpos(lower(concat_ws(' ', f.title, coalesce(f.\"desc\", ''), coalesce(cast(f.topics as text), ''))), lower(cast(:kw as text))) > 0)",
            nativeQuery = true)
    long countVisibleFiltered(@Param("pattern") String pattern,
                              @Param("kw") String keyword);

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

    /* ── 后台 ───────────────────────────────── */

    /** 后台内容列表：含已删除/已隐藏，标题模糊搜索；分页在 SQL 内显式 offset/fetch */
    @Query(value = "select * from feed_items f where (cast(:kw as text) = '' "
            + "or lower(f.title) like lower('%' || cast(:kw as text) || '%')) "
            + "order by f.published_at desc limit :size offset :offset", nativeQuery = true)
    List<FeedItem> adminList(@Param("kw") String keyword,
                             @Param("size") int size,
                             @Param("offset") int offset);

    @Query(value = "select count(*) from feed_items f where (cast(:kw as text) = '' "
            + "or lower(f.title) like lower('%' || cast(:kw as text) || '%'))", nativeQuery = true)
    long adminCount(@Param("kw") String keyword);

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

    @Modifying
    @Query("update FeedItem f set f.comments = case when f.comments > 0 then f.comments - 1 else 0 end where f.id = :id")
    void decrementComments(@Param("id") UUID id);

    /** 浏览量回写（fire-and-forget） */
    @Modifying
    @Query("update FeedItem f set f.views = coalesce(f.views, 0) + 1 where f.id = :id")
    void incrementViews(@Param("id") UUID id);
}

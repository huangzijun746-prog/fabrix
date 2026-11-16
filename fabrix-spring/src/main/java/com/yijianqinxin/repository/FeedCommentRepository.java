package com.yijianqinxin.repository;

import com.yijianqinxin.entity.FeedComment;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface FeedCommentRepository extends JpaRepository<FeedComment, UUID> {

    /** 顶级评论（parentId 为空、未删除），按时间倒序分页 */
    @Query("select c from FeedComment c where c.feedItemId = :itemId and c.parentId is null and c.isDeleted = false order by c.createdAt desc")
    List<FeedComment> findTopComments(@Param("itemId") UUID itemId, Pageable pageable);

    long countByFeedItemIdAndIsDeletedFalse(UUID feedItemId);

    /** 回复：按创建时间正序 */
    @Query("select c from FeedComment c where c.parentId = :parentId and c.isDeleted = false order by c.createdAt asc")
    List<FeedComment> findReplies(@Param("parentId") UUID parentId);

    /** 各顶级评论的回复数（不含已删除，对齐 getComments 的 replyCounts 查询） */
    @Query("select c.parentId, count(c) from FeedComment c where c.parentId in :ids and c.isDeleted = false group by c.parentId")
    List<Object[]> countRepliesByParentIds(@Param("ids") List<UUID> ids);

    /** 子回复数（对齐 getReplies 的 subReplyCounts，注意 Node 版这里不过滤 isDeleted） */
    @Query("select c.parentId, count(c) from FeedComment c where c.parentId in :ids group by c.parentId")
    List<Object[]> countSubRepliesByParentIds(@Param("ids") List<UUID> ids);

    /** 评论点赞原子自增 / 回退 */
    @Modifying
    @Query("update FeedComment c set c.likes = c.likes + 1 where c.id = :id")
    void incrementLikes(@Param("id") UUID id);

    @Modifying
    @Query("update FeedComment c set c.likes = case when c.likes > 0 then c.likes - 1 else 0 end where c.id = :id")
    void decrementLikes(@Param("id") UUID id);
}

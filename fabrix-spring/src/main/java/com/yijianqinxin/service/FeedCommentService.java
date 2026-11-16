package com.yijianqinxin.service;

import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.entity.*;
import com.yijianqinxin.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.concurrent.ThreadPoolExecutor;

/**
 * 评论服务 —— 对齐 Node 版 src/services/feed-comment.service.ts：
 * 顶级评论分页（含回复数/点赞状态）、回复列表（含 replyToName）、发评论（计数+通知）、
 * 评论点赞 toggle。
 */
@Service
public class FeedCommentService {

    private static final Logger log = LoggerFactory.getLogger(FeedCommentService.class);

    private final FeedCommentRepository commentRepo;
    private final FeedCommentLikeRepository commentLikeRepo;
    private final FeedItemRepository itemRepo;
    private final UserRepository userRepo;
    private final NotificationService notification;

    /** fire-and-forget 通知线程池（对齐 Node 版 Promise.resolve().then()） */
    private final ThreadPoolExecutor notifyPool = new ThreadPoolExecutor(
            1, 2, 60, java.util.concurrent.TimeUnit.SECONDS,
            new java.util.concurrent.LinkedBlockingQueue<>(200),
            r -> { Thread t = new Thread(r, "comment-notify"); t.setDaemon(true); return t; }
    );

    public FeedCommentService(FeedCommentRepository commentRepo,
                              FeedCommentLikeRepository commentLikeRepo,
                              FeedItemRepository itemRepo,
                              UserRepository userRepo,
                              NotificationService notification) {
        this.commentRepo = commentRepo;
        this.commentLikeRepo = commentLikeRepo;
        this.itemRepo = itemRepo;
        this.userRepo = userRepo;
        this.notification = notification;
    }

    /* ── 顶级评论（分页） ───────────────────────── */

    public Map<String, Object> getComments(String feedItemId, UUID userId, int page, int pageSize) {
        UUID itemId = parseId(feedItemId, "内容不存在");
        int p = Math.max(1, page);
        int size = Math.min(50, Math.max(1, pageSize));
        int offset = (p - 1) * size;

        List<FeedComment> rows = commentRepo.findTopComments(itemId, PageRequest.of(p - 1, size));
        long total = commentRepo.countByFeedItemIdAndIsDeletedFalse(itemId);

        List<UUID> ids = rows.stream().map(FeedComment::getId).toList();

        // 回复数（不含已删除）
        Map<UUID, Integer> replyCounts = new HashMap<>();
        if (!ids.isEmpty()) {
            for (Object[] r : commentRepo.countRepliesByParentIds(ids)) {
                replyCounts.put((UUID) r[0], ((Number) r[1]).intValue());
            }
        }

        Set<UUID> likedSet = getLikedCommentIds(userId, ids);

        List<Map<String, Object>> items = new ArrayList<>(rows.size());
        for (FeedComment c : rows) {
            items.add(commentDto(c, null, likedSet.contains(c.getId()),
                    replyCounts.getOrDefault(c.getId(), 0)));
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items);
        result.put("total", total);
        result.put("page", p);
        result.put("pageSize", size);
        result.put("hasMore", (long) offset + rows.size() < total);
        return result;
    }

    /* ── 回复列表 ───────────────────────────────── */

    public List<Map<String, Object>> getReplies(String commentId, UUID userId) {
        UUID parentId = parseId(commentId, "评论不存在");
        List<FeedComment> rows = commentRepo.findReplies(parentId);

        List<UUID> allIds = rows.stream().map(FeedComment::getId).toList();
        Set<UUID> likedSet = getLikedCommentIds(userId, allIds);

        // replyToId -> 昵称
        Map<UUID, String> replyToNames = new HashMap<>();
        List<UUID> replyToIds = rows.stream()
                .map(FeedComment::getReplyToId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (!replyToIds.isEmpty()) {
            for (UUID cid : replyToIds) {
                commentRepo.findById(cid).ifPresent(c -> {
                    String name = userRepo.findById(c.getUserId())
                            .map(User::getNickname).orElse("匿名");
                    replyToNames.put(cid, name != null ? name : "匿名");
                });
            }
        }

        // 子回复数（注意：Node 版这里不过滤 isDeleted，对齐之）
        Map<UUID, Integer> subReplyCounts = new HashMap<>();
        if (!allIds.isEmpty()) {
            for (Object[] r : commentRepo.countSubRepliesByParentIds(allIds)) {
                subReplyCounts.put((UUID) r[0], ((Number) r[1]).intValue());
            }
        }

        List<Map<String, Object>> result = new ArrayList<>(rows.size());
        for (FeedComment c : rows) {
            String replyToName = c.getReplyToId() != null
                    ? replyToNames.getOrDefault(c.getReplyToId(), null) : null;
            result.add(commentDto(c, replyToName, likedSet.contains(c.getId()),
                    subReplyCounts.getOrDefault(c.getId(), 0)));
        }
        return result;
    }

    /* ── 发评论 ─────────────────────────────────── */

    @Transactional
    public Map<String, Object> postComment(UUID userId, String feedItemId, String content,
                                           String parentId, String replyToId) {
        UUID itemId = parseId(feedItemId, "内容不存在");
        FeedItem item = itemRepo.findById(itemId)
                .orElseThrow(() -> new BusinessException("内容不存在", 404));

        UUID parsedParentId = parentId != null ? UUID.fromString(parentId) : null;
        UUID actualReplyToId = replyToId != null ? UUID.fromString(replyToId)
                : parsedParentId;

        String replyToName = null;
        if (actualReplyToId != null) {
            replyToName = commentRepo.findById(actualReplyToId)
                    .flatMap(c -> userRepo.findById(c.getUserId()))
                    .map(User::getNickname)
                    .map(n -> n != null ? n : "匿名")
                    .orElse("匿名");
        }

        FeedComment comment = new FeedComment();
        comment.setFeedItemId(itemId);
        comment.setUserId(userId);
        comment.setContent(content);
        comment.setParentId(parsedParentId);
        comment.setReplyToId(actualReplyToId);
        comment.setLikes(0);
        comment.setIsDeleted(false);
        comment = commentRepo.saveAndFlush(comment);

        itemRepo.incrementComments(itemId);

        User user = userRepo.findById(userId).orElse(null);

        UUID finalReplyToId = actualReplyToId;
        notifyPool.execute(() -> {
            try {
                if (user == null) return;
                String actorName = user.getNickname() != null ? user.getNickname() : "某用户";

                if (!item.getAuthorId().equals(userId)) {
                    notification.notify("comment", item.getAuthorId(), new NotificationService.NotifyData(
                            actorName, user.getAvatar(), item.getTitle(),
                            itemId.toString(), "feed", content));
                }

                if (finalReplyToId != null) {
                    commentRepo.findById(finalReplyToId).ifPresent(target -> {
                        if (!target.getUserId().equals(userId)) {
                            notification.notify("comment", target.getUserId(), new NotificationService.NotifyData(
                                    actorName, user.getAvatar(), item.getTitle(),
                                    itemId.toString(), "feed", content));
                        }
                    });
                }
            } catch (Exception e) {
                log.error("[Comment] 评论通知发送失败: {}", e.getMessage());
            }
        });

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", comment.getId().toString());
        dto.put("parentId", comment.getParentId() != null ? comment.getParentId().toString() : null);
        dto.put("replyToName", replyToName);
        dto.put("content", comment.getContent());
        dto.put("likes", 0);
        dto.put("liked", false);
        dto.put("replyCount", 0);
        dto.put("createdAt", comment.getCreatedAt() != null ? comment.getCreatedAt().toString() : null);
        Map<String, Object> u = new LinkedHashMap<>();
        u.put("id", userId.toString());
        u.put("name", user != null && user.getNickname() != null ? user.getNickname() : "匿名");
        u.put("avatar", user != null && user.getAvatar() != null ? user.getAvatar() : "");
        dto.put("user", u);
        return dto;
    }

    /* ── 评论点赞 ───────────────────────────────── */

    @Transactional
    public Map<String, Object> toggleLike(UUID userId, String commentId) {
        UUID cid = parseId(commentId, "评论不存在");
        Optional<FeedCommentLike> existing = commentLikeRepo.findByUserIdAndCommentId(userId, cid);
        boolean liked;
        if (existing.isPresent()) {
            commentLikeRepo.delete(existing.get());
            commentRepo.decrementLikes(cid);
            liked = false;
        } else {
            FeedCommentLike like = new FeedCommentLike();
            like.setUserId(userId);
            like.setCommentId(cid);
            commentLikeRepo.save(like);
            commentRepo.incrementLikes(cid);
            liked = true;

            notifyPool.execute(() -> {
                try {
                    User liker = userRepo.findById(userId).orElse(null);
                    FeedComment comment = commentRepo.findById(cid).orElse(null);
                    if (liker != null && comment != null && !comment.getUserId().equals(userId)) {
                        notification.notify("like", comment.getUserId(), new NotificationService.NotifyData(
                                liker.getNickname() != null ? liker.getNickname() : "某用户",
                                liker.getAvatar(), null,
                                comment.getFeedItemId().toString(), "feed", null));
                    }
                } catch (Exception e) {
                    log.error("[Comment] 评论点赞通知发送失败: {}", e.getMessage());
                }
            });
        }

        FeedComment row = commentRepo.findById(cid)
                .orElseThrow(() -> new BusinessException("评论不存在", 404));
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("liked", liked);
        result.put("likes", row.getLikes() != null ? row.getLikes() : 0);
        return result;
    }

    /* ── 工具 ───────────────────────────────────── */

    private Set<UUID> getLikedCommentIds(UUID userId, List<UUID> commentIds) {
        if (userId == null || commentIds.isEmpty()) return Set.of();
        Set<UUID> result = new HashSet<>();
        for (FeedCommentLike l : commentLikeRepo.findByUserIdAndCommentIdIn(userId, commentIds)) {
            result.add(l.getCommentId());
        }
        return result;
    }

    private Map<String, Object> commentDto(FeedComment c, String replyToName, boolean liked, int replyCount) {
        User user = userRepo.findById(c.getUserId()).orElse(null);
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", c.getId().toString());
        dto.put("parentId", c.getParentId() != null ? c.getParentId().toString() : null);
        dto.put("replyToName", replyToName);
        dto.put("content", c.getContent());
        dto.put("likes", c.getLikes() != null ? c.getLikes() : 0);
        dto.put("liked", liked);
        dto.put("replyCount", replyCount);
        dto.put("createdAt", c.getCreatedAt() != null ? c.getCreatedAt().toString() : null);
        Map<String, Object> u = new LinkedHashMap<>();
        u.put("id", c.getUserId().toString());
        u.put("name", user != null && user.getNickname() != null ? user.getNickname() : "匿名");
        u.put("avatar", user != null && user.getAvatar() != null ? user.getAvatar() : "");
        dto.put("user", u);
        return dto;
    }

    private static UUID parseId(String id, String notFoundMessage) {
        try {
            return UUID.fromString(id);
        } catch (IllegalArgumentException e) {
            throw new BusinessException(notFoundMessage, 404);
        }
    }
}

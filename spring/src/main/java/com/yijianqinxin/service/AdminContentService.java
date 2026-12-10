package com.yijianqinxin.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.entity.FeedComment;
import com.yijianqinxin.entity.FeedItem;
import com.yijianqinxin.entity.Studio;
import com.yijianqinxin.entity.User;
import com.yijianqinxin.repository.*;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * 后台 · 内容审核：帖子/评论列表、下架、恢复、删除。
 *
 * 说明：C 端已有「作者自己删/隐藏」的接口（FeedService），这里额外提供
 * 管理员对任意内容的强制下架能力，并写 admin_logs 审计。
 * 所有状态变更都走软删（is_deleted / hidden），不做物理删除。
 */
@Service
public class AdminContentService {

    private final FeedItemRepository itemRepo;
    private final FeedCommentRepository commentRepo;
    private final UserRepository userRepo;
    private final StudioRepository studioRepo;
    private final StringRedisTemplate redis;
    private final AdminLogService adminLog;
    private final ObjectMapper mapper;

    public AdminContentService(FeedItemRepository itemRepo, FeedCommentRepository commentRepo,
                               UserRepository userRepo, StudioRepository studioRepo,
                               StringRedisTemplate redis, AdminLogService adminLog,
                               ObjectMapper mapper) {
        this.itemRepo = itemRepo;
        this.commentRepo = commentRepo;
        this.userRepo = userRepo;
        this.studioRepo = studioRepo;
        this.redis = redis;
        this.adminLog = adminLog;
        this.mapper = mapper;
    }

    /* ── 帖子 ───────────────────────────────────── */

    public Map<String, Object> listPosts(String keyword, int page, int pageSize) {
        int p = Math.max(1, page);
        int size = Math.min(100, Math.max(1, pageSize));
        String kw = keyword == null ? "" : keyword.trim();

        List<FeedItem> rows = itemRepo.adminList(kw, size, (p - 1) * size);
        long total = itemRepo.adminCount(kw);

        List<Map<String, Object>> items = new ArrayList<>(rows.size());
        for (FeedItem r : rows) items.add(adminItemDto(r));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items);
        result.put("total", total);
        result.put("page", p);
        result.put("pageSize", size);
        result.put("hasMore", (long) (p - 1) * size + rows.size() < total);
        return result;
    }

    @Transactional
    public Map<String, Object> updatePost(String itemId, Boolean hidden, Boolean deleted, String adminUid,
                                          HttpServletRequest request) {
        FeedItem item = findItem(itemId);
        if (hidden == null && deleted == null) {
            throw new BusinessException("没有需要修改的状态", 400);
        }
        Map<String, Object> before = new LinkedHashMap<>();
        Map<String, Object> after = new LinkedHashMap<>();
        if (hidden != null) {
            before.put("hidden", Boolean.TRUE.equals(item.getHidden()));
            item.setHidden(hidden);
            after.put("hidden", hidden);
        }
        if (deleted != null) {
            before.put("isDeleted", Boolean.TRUE.equals(item.getIsDeleted()));
            item.setIsDeleted(deleted);
            after.put("isDeleted", deleted);
        }
        itemRepo.save(item);

        // 详情接口按 id 缓存（cache:feed:item），状态变了要清掉
        try {
            redis.delete("feed:item:" + item.getId());
        } catch (Exception ignored) {
        }

        adminLog.record(UUID.fromString(adminUid), request, "update_feed_item",
                "feed", item.getId().toString(), before, after);
        return adminItemDto(item);
    }

    /* ── 评论 ───────────────────────────────────── */

    public Map<String, Object> listComments(String keyword, int page, int pageSize) {
        int p = Math.max(1, page);
        int size = Math.min(100, Math.max(1, pageSize));
        String kw = keyword == null ? "" : keyword.trim();

        List<FeedComment> rows = commentRepo.adminList(kw, size, (p - 1) * size);
        long total = commentRepo.adminCount(kw);

        List<Map<String, Object>> items = new ArrayList<>(rows.size());
        for (FeedComment c : rows) items.add(adminCommentDto(c));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items);
        result.put("total", total);
        result.put("page", p);
        result.put("pageSize", size);
        result.put("hasMore", (long) (p - 1) * size + rows.size() < total);
        return result;
    }

    /** 某帖子下的全部评论（含已删除），方便随帖审核 */
    public Map<String, Object> listCommentsOfPost(String itemId, int page, int pageSize) {
        UUID id = parseUuid(itemId, "帖子不存在");
        int p = Math.max(1, page);
        int size = Math.min(100, Math.max(1, pageSize));
        List<FeedComment> rows = commentRepo.adminFindByFeedItemId(id, PageRequest.of(p - 1, size));
        List<Map<String, Object>> items = new ArrayList<>(rows.size());
        for (FeedComment c : rows) items.add(adminCommentDto(c));
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items);
        result.put("page", p);
        result.put("pageSize", size);
        return result;
    }

    @Transactional
    public Map<String, Object> updateComment(String commentId, boolean deleted, String adminUid,
                                             HttpServletRequest request) {
        FeedComment comment = findComment(commentId);
        boolean before = Boolean.TRUE.equals(comment.getIsDeleted());
        comment.setIsDeleted(deleted);
        commentRepo.save(comment);

        // 评论计数只在「未删除 → 删除」时回退一次，恢复时补回
        if (before != deleted) {
            try {
                if (deleted) {
                    itemRepo.decrementComments(comment.getFeedItemId());
                } else {
                    itemRepo.incrementComments(comment.getFeedItemId());
                }
            } catch (Exception ignored) {
                // 计数异常不影响审核结果
            }
        }

        adminLog.record(UUID.fromString(adminUid), request, deleted ? "delete_comment" : "restore_comment",
                "comment", comment.getId().toString(),
                Map.of("isDeleted", before), Map.of("isDeleted", deleted));
        return adminCommentDto(comment);
    }

    /* ── 内部 ───────────────────────────────────── */

    private FeedItem findItem(String itemId) {
        return itemRepo.findById(parseUuid(itemId, "帖子不存在"))
                .orElseThrow(() -> new BusinessException("帖子不存在", 404));
    }

    private FeedComment findComment(String commentId) {
        return commentRepo.findById(parseUuid(commentId, "评论不存在"))
                .orElseThrow(() -> new BusinessException("评论不存在", 404));
    }

    private static UUID parseUuid(String id, String notFoundMessage) {
        try {
            return UUID.fromString(id);
        } catch (IllegalArgumentException e) {
            throw new BusinessException(notFoundMessage, 404);
        }
    }

    private Map<String, Object> adminItemDto(FeedItem r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId().toString());
        m.put("authorId", r.getAuthorId().toString());
        m.put("image", r.getImage());
        m.put("images", parseArray(r.getImages()));
        m.put("tag", r.getTag());
        m.put("title", r.getTitle());
        m.put("desc", r.getDesc());
        m.put("topics", parseArray(r.getTopics()));
        m.put("likes", nvl(r.getLikes()));
        m.put("comments", nvl(r.getComments()));
        m.put("collects", nvl(r.getCollects()));
        m.put("views", nvl(r.getViews()));
        m.put("hidden", Boolean.TRUE.equals(r.getHidden()));
        m.put("isDeleted", Boolean.TRUE.equals(r.getIsDeleted()));
        m.put("publishedAt", r.getPublishedAt() != null ? r.getPublishedAt().toString() : null);
        m.put("createdAt", r.getCreatedAt() != null ? r.getCreatedAt().toString() : null);

        // 作者信息（user / studio 双解析，与 C 端展示一致）
        Studio studio = studioRepo.findById(r.getAuthorId()).orElse(null);
        User user = studio == null ? userRepo.findById(r.getAuthorId()).orElse(null) : null;
        Map<String, Object> author = new LinkedHashMap<>();
        author.put("id", r.getAuthorId().toString());
        author.put("name", studio != null && studio.getName() != null ? studio.getName()
                : user != null && user.getNickname() != null ? user.getNickname() : "匿名");
        author.put("isStudio", studio != null);
        m.put("author", author);
        return m;
    }

    private Map<String, Object> adminCommentDto(FeedComment c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId().toString());
        m.put("feedItemId", c.getFeedItemId().toString());
        m.put("userId", c.getUserId().toString());
        m.put("parentId", c.getParentId() != null ? c.getParentId().toString() : null);
        m.put("content", c.getContent());
        m.put("likes", nvl(c.getLikes()));
        m.put("isDeleted", Boolean.TRUE.equals(c.getIsDeleted()));
        m.put("createdAt", c.getCreatedAt() != null ? c.getCreatedAt().toString() : null);
        m.put("userName", userRepo.findById(c.getUserId())
                .map(User::getNickname).orElse("匿名"));
        return m;
    }

    private List<String> parseArray(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            List<String> result = new ArrayList<>();
            for (JsonNode n : mapper.readTree(json)) result.add(n.asText(""));
            return result;
        } catch (Exception e) {
            return List.of();
        }
    }

    private static int nvl(Integer v) { return v != null ? v : 0; }
}

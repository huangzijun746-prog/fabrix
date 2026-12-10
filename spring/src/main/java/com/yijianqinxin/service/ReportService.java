package com.yijianqinxin.service;

import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.dto.AdminDtos.ReportRequest;
import com.yijianqinxin.entity.FeedComment;
import com.yijianqinxin.entity.FeedItem;
import com.yijianqinxin.entity.Studio;
import com.yijianqinxin.entity.User;
import com.yijianqinxin.repository.*;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.OffsetDateTime;
import java.util.*;

/**
 * 举报 —— 用户提交（C 端） + 后台处理（B 端）。
 *
 * reports 表的 target_type / status 是 PG 枚举列，JPA 无法正确推断枚举参数类型，
 * 因此这里沿用仓库内 NotificationService 的做法：用 JdbcTemplate 原生 SQL + 显式 cast。
 */
@Service
public class ReportService {

    /** 可举报的目标类型：当前只开放社区内容与用户 */
    private static final Set<String> TARGET_TYPES = Set.of("feed", "comment", "user");
    private static final Set<String> STATUSES = Set.of("pending", "approved", "rejected");

    private final JdbcTemplate jdbc;
    private final FeedItemRepository itemRepo;
    private final FeedCommentRepository commentRepo;
    private final UserRepository userRepo;
    private final StudioRepository studioRepo;
    private final StringRedisTemplate redis;
    private final AdminLogService adminLog;

    public ReportService(JdbcTemplate jdbc, FeedItemRepository itemRepo,
                         FeedCommentRepository commentRepo, UserRepository userRepo,
                         StudioRepository studioRepo, StringRedisTemplate redis,
                         AdminLogService adminLog) {
        this.jdbc = jdbc;
        this.itemRepo = itemRepo;
        this.commentRepo = commentRepo;
        this.userRepo = userRepo;
        this.studioRepo = studioRepo;
        this.redis = redis;
        this.adminLog = adminLog;
    }

    /* ── 用户提交 ───────────────────────────────── */

    @Transactional
    public Map<String, Object> submit(UUID reporterId, ReportRequest body) {
        if (!TARGET_TYPES.contains(body.targetType())) {
            throw new BusinessException("不支持的举报类型：" + body.targetType(), 400);
        }
        UUID targetId = parseUuid(body.targetId(), "举报对象不存在");
        assertTargetExists(body.targetType(), targetId);

        UUID id = UUID.randomUUID();
        jdbc.update(
                "insert into reports (id, reporter_id, target_type, target_id, reason, description, status, created_at) "
                        + "values (?, ?::uuid, ?::report_target_type, ?::uuid, ?, ?, ?::report_status, now())",
                id, reporterId, body.targetType(), targetId,
                body.reason().trim(), body.description() != null ? body.description().trim() : null,
                "pending");

        return Map.of("id", id.toString(), "status", "pending");
    }

    /** 校验被举报对象存在；同一个人重复举报同一对象不做去重（后台可合并处理） */
    private void assertTargetExists(String targetType, UUID targetId) {
        switch (targetType) {
            case "feed" -> itemRepo.findById(targetId)
                    .orElseThrow(() -> new BusinessException("举报的帖子不存在", 404));
            case "comment" -> commentRepo.findById(targetId)
                    .orElseThrow(() -> new BusinessException("举报的评论不存在", 404));
            case "user" -> {
                if (userRepo.findById(targetId).isEmpty()
                        && studioRepo.findById(targetId).isEmpty()) {
                    throw new BusinessException("举报的用户不存在", 404);
                }
            }
            default -> throw new BusinessException("不支持的举报类型：" + targetType, 400);
        }
    }

    /* ── 后台列表 ───────────────────────────────── */

    public Map<String, Object> list(String status, int page, int pageSize) {
        int p = Math.max(1, page);
        int size = Math.min(100, Math.max(1, pageSize));
        String st = status == null || status.isBlank() ? null : validStatus(status);

        String where = st == null ? "" : " where status = ?::report_status";
        Object[] countArgs = st == null ? new Object[0] : new Object[]{st};
        Long total = jdbc.queryForObject("select count(*) from reports" + where, Long.class, countArgs);
        long totalRows = total != null ? total : 0;

        String sql = "select id, reporter_id, target_type, target_id, reason, description, status, "
                + "handler_id, handled_at, created_at from reports"
                + where + " order by created_at desc limit ? offset ?";
        Object[] listArgs = st == null
                ? new Object[]{size, (p - 1) * size}
                : new Object[]{st, size, (p - 1) * size};
        List<Map<String, Object>> rows = jdbc.queryForList(sql, listArgs);

        List<Map<String, Object>> items = new ArrayList<>(rows.size());
        for (Map<String, Object> r : rows) items.add(reportDto(r));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items);
        result.put("total", totalRows);
        result.put("page", p);
        result.put("pageSize", size);
        result.put("hasMore", (long) (p - 1) * size + rows.size() < totalRows);
        return result;
    }

    /* ── 后台处理 ───────────────────────────────── */

    @Transactional
    public Map<String, Object> handle(String reportId, String status, String action,
                                      String adminUid, HttpServletRequest request) {
        UUID id = parseUuid(reportId, "举报不存在");
        Map<String, Object> row = findReport(id);

        String targetType = String.valueOf(row.get("target_type"));
        UUID targetId = (UUID) row.get("target_id");
        String before = String.valueOf(row.get("status"));

        if (!"pending".equals(before)) {
            throw new BusinessException("该举报已处理", 409);
        }
        String newStatus = validStatus(status);
        if ("pending".equals(newStatus)) {
            throw new BusinessException("处理结果只能是 approved 或 rejected", 400);
        }

        // action 只对 feed/comment 生效；none 表示仅改状态不处置内容
        String act = action == null || action.isBlank() ? "none" : action;
        if (!Set.of("none", "hide", "delete").contains(act)) {
            throw new BusinessException("不支持的处置动作：" + act, 400);
        }

        List<String> sideEffects = new ArrayList<>();
        if (!"none".equals(act)) {
            if ("feed".equals(targetType)) {
                applyToItem(targetId, act, sideEffects);
            } else if ("comment".equals(targetType)) {
                applyToComment(targetId, act, sideEffects);
            } else {
                throw new BusinessException("该举报类型不支持内容处置动作，请只修改处理结果", 400);
            }
        }

        jdbc.update("update reports set status = ?::report_status, handler_id = ?::uuid, handled_at = now() "
                        + "where id = ?::uuid",
                newStatus, adminUid, id);

        Map<String, Object> audit = new LinkedHashMap<>();
        audit.put("reportStatus", newStatus);
        audit.put("targetType", targetType);
        audit.put("targetId", targetId.toString());
        audit.put("action", act);
        adminLog.record(UUID.fromString(adminUid), request, "handle_report",
                "report", id.toString(),
                Map.of("status", before), audit);

        Map<String, Object> result = reportDto(findReport(id));
        result.put("sideEffects", sideEffects);
        return result;
    }

    private void applyToItem(UUID itemId, String action, List<String> effects) {
        FeedItem item = itemRepo.findById(itemId)
                .orElseThrow(() -> new BusinessException("被举报的帖子不存在", 404));
        if ("hide".equals(action)) {
            item.setHidden(true);
            effects.add("帖子已下架");
        } else {
            item.setIsDeleted(true);
            effects.add("帖子已删除");
        }
        itemRepo.save(item);
        // 清详情缓存
        try {
            redis.delete("feed:item:" + item.getId());
        } catch (Exception ignored) {
        }
    }

    private void applyToComment(UUID commentId, String action, List<String> effects) {
        FeedComment comment = commentRepo.findById(commentId)
                .orElseThrow(() -> new BusinessException("被举报的评论不存在", 404));
        if (!Boolean.TRUE.equals(comment.getIsDeleted())) {
            comment.setIsDeleted(true);
            commentRepo.save(comment);
            try {
                itemRepo.decrementComments(comment.getFeedItemId());
            } catch (Exception ignored) {
            }
            effects.add("评论已删除");
        }
    }

    /* ── 内部 ───────────────────────────────────── */

    private Map<String, Object> findReport(UUID id) {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "select id, reporter_id, target_type, target_id, reason, description, status, "
                        + "handler_id, handled_at, created_at from reports where id = ?::uuid", id);
        if (rows.isEmpty()) {
            throw new BusinessException("举报不存在", 404);
        }
        return rows.get(0);
    }

    private static String validStatus(String status) {
        if (!STATUSES.contains(status)) {
            throw new BusinessException("无效的举报状态：" + status, 400);
        }
        return status;
    }

    private static UUID parseUuid(String id, String message) {
        try {
            return UUID.fromString(id);
        } catch (IllegalArgumentException e) {
            throw new BusinessException(message, 404);
        }
    }

    private Map<String, Object> reportDto(Map<String, Object> r) {
        UUID reporterId = (UUID) r.get("reporter_id");
        UUID targetId = (UUID) r.get("target_id");
        String targetType = String.valueOf(r.get("target_type"));

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.get("id").toString());
        m.put("reporterId", reporterId.toString());
        m.put("reporterName", userRepo.findById(reporterId)
                .map(User::getNickname).orElse("匿名"));
        m.put("targetType", targetType);
        m.put("targetId", targetId.toString());
        m.put("reason", r.get("reason"));
        m.put("description", r.get("description"));
        m.put("status", String.valueOf(r.get("status")));
        Object handlerId = r.get("handler_id");
        m.put("handlerId", handlerId != null ? handlerId.toString() : null);
        m.put("handledAt", iso(r.get("handled_at")));
        m.put("createdAt", iso(r.get("created_at")));
        m.put("targetSummary", targetSummary(targetType, targetId));
        // 给前端直接跳转原文用；对象已删除时可以是 null
        m.put("targetExists", targetExists(targetType, targetId));
        return m;
    }

    /** 被举报对象目前是否仍存在（用户已删除的帖子 / 评论可能已不存在） */
    private boolean targetExists(String targetType, UUID targetId) {
        return switch (targetType) {
            case "feed" -> itemRepo.findById(targetId).isPresent();
            case "comment" -> commentRepo.findById(targetId).isPresent();
            case "user" -> userRepo.findById(targetId).isPresent() || studioRepo.findById(targetId).isPresent();
            default -> false;
        };
    }

    private static String iso(Object value) {
        if (value instanceof Timestamp ts) return ts.toLocalDateTime().toString();
        if (value instanceof OffsetDateTime odt) return odt.toString();
        return value != null ? value.toString() : null;
    }

    /** 给后台列表展示被举报对象的一句话摘要 */
    private String targetSummary(String targetType, UUID targetId) {
        try {
            switch (targetType) {
                case "feed":
                    return itemRepo.findById(targetId)
                            .map(i -> "帖子：" + (i.getTitle() != null ? i.getTitle() : ""))
                            .orElse("帖子已不存在");
                case "comment":
                    return commentRepo.findById(targetId).map(c -> {
                        String content = c.getContent() != null ? c.getContent() : "";
                        return "评论：" + (content.length() > 40 ? content.substring(0, 40) + "…" : content);
                    }).orElse("评论已不存在");
                case "user":
                    return userRepo.findById(targetId)
                            .map(u -> "用户：" + (u.getNickname() != null ? u.getNickname() : u.getId()))
                            .orElseGet(() -> studioRepo.findById(targetId)
                                    .map(Studio::getName).map(n -> "工作室：" + n).orElse("用户已不存在"));
                default:
                    return "";
            }
        } catch (Exception e) {
            return "";
        }
    }
}

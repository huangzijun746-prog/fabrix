package com.yijianqinxin.service;

import com.yijianqinxin.common.BusinessException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * 系统通知服务 —— 负责站内通知写入、列表分页查询、未读计数（Redis 缓存）与已读更新。
 * type 是 PG enum 列（notification_type），走 JdbcTemplate 原生 SQL 以便显式 cast。
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private static final Set<String> VALID_TYPES = Set.of(
            "like", "comment", "follow", "new_post", "system", "message"
    );

    private static String unreadKey(UUID userId) {
        return "notif:unread:" + userId;
    }

    private final JdbcTemplate jdbc;
    private final StringRedisTemplate redis;
    private final ObjectMapper mapper;

    public NotificationService(JdbcTemplate jdbc, StringRedisTemplate redis, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.redis = redis;
        this.mapper = mapper;
    }

    /** notify 的入参 */
    public record NotifyData(String actorName, String actorAvatar, String targetTitle,
                             String targetId, String targetType, String content) {}

    /**
     * 即时通知：写入 DB。失败只记日志，不影响主流程（对齐 Node 版 try/catch 行为）。
     */
    public void notify(String type, UUID receiverId, NotifyData data) {
        String title = buildTitle(type, data);
        try {
            jdbc.update(
                    "insert into notifications (id, user_id, type, title, content, avatar, target_id, target_type, read, created_at) "
                            + "values (?, ?, ?::notification_type, ?, ?, ?, ?::uuid, ?, false, now())",
                    UUID.randomUUID(), receiverId, type, title,
                    data.content(), data.actorAvatar(),
                    data.targetId() != null ? UUID.fromString(data.targetId()) : null,
                    data.targetType()
            );
            invalidateUnreadCache(receiverId);
        } catch (Exception e) {
            log.error("[通知] 推送失败 ({} -> {}): {}", type, receiverId, e.getMessage());
        }
    }

    /** 获取当前用户未读通知数（优先读 Redis 缓存，miss 回查 DB） */
    public long getUnreadCount(UUID userId) {
        String key = unreadKey(userId);
        try {
            String cached = redis.opsForValue().get(key);
            if (cached != null) {
                return Long.parseLong(cached);
            }
        } catch (Exception ignored) {
        }

        Long count = jdbc.queryForObject(
                "select count(*) from notifications where user_id = ? and read = false",
                Long.class,
                userId
        );
        long val = count != null ? count : 0L;
        try {
            redis.opsForValue().set(key, String.valueOf(val), Duration.ofMinutes(5));
        } catch (Exception ignored) {
        }
        return val;
    }

    /** 分页查询通知列表，支持 filter = all | unread | like | comment | follow | new_post | system */
    public Map<String, Object> listNotifications(UUID userId, int page, int pageSize, String filter) {
        int p = Math.max(1, page);
        int size = Math.min(50, Math.max(1, pageSize));
        int offset = (p - 1) * size;

        String f = filter != null ? filter.trim().toLowerCase(Locale.ROOT) : "all";
        StringBuilder where = new StringBuilder(" where user_id = ?");
        List<Object> countArgs = new ArrayList<>();
        countArgs.add(userId);

        if ("unread".equals(f)) {
            where.append(" and read = false");
        } else if (VALID_TYPES.contains(f)) {
            where.append(" and type = ?::notification_type");
            countArgs.add(f);
        }

        Long totalObj = jdbc.queryForObject(
                "select count(*) from notifications" + where,
                Long.class,
                countArgs.toArray()
        );
        long total = totalObj != null ? totalObj : 0L;

        List<Object> listArgs = new ArrayList<>(countArgs);
        listArgs.add(size);
        listArgs.add(offset);

        List<Map<String, Object>> items = jdbc.query(
                "select id, type::text as type, title, content, avatar, target_id, target_type, read, created_at "
                        + "from notifications" + where
                        + " order by created_at desc limit ? offset ?",
                (rs, rowNum) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", rs.getObject("id", UUID.class).toString());
                    m.put("type", rs.getString("type"));
                    m.put("title", rs.getString("title"));
                    m.put("content", rs.getString("content"));
                    m.put("avatar", rs.getString("avatar"));
                    UUID targetId = rs.getObject("target_id", UUID.class);
                    m.put("targetId", targetId != null ? targetId.toString() : null);
                    m.put("targetType", rs.getString("target_type"));
                    m.put("read", rs.getBoolean("read"));
                    Timestamp ts = rs.getTimestamp("created_at");
                    m.put("createdAt", ts != null ? ts.toInstant().toString() : null);
                    return m;
                },
                listArgs.toArray()
        );

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items);
        result.put("total", total);
        result.put("page", p);
        result.put("pageSize", size);
        result.put("hasMore", (long) offset + items.size() < total);
        result.put("unreadCount", getUnreadCount(userId));
        return result;
    }

    /** 单条通知标记已读 */
    public void markAsRead(UUID userId, String notificationId) {
        UUID id = parseUuid(notificationId);
        jdbc.update(
                "update notifications set read = true where id = ? and user_id = ? and read = false",
                id, userId
        );
        invalidateUnreadCache(userId);
    }

    /** 全部通知标记已读 */
    public int markAllAsRead(UUID userId) {
        int updated = jdbc.update(
                "update notifications set read = true where user_id = ? and read = false",
                userId
        );
        try {
            redis.opsForValue().set(unreadKey(userId), "0", Duration.ofMinutes(5));
        } catch (Exception ignored) {
        }
        return updated;
    }

    /** 删除单条通知 */
    public void deleteNotification(UUID userId, String notificationId) {
        UUID id = parseUuid(notificationId);
        int affected = jdbc.update(
                "delete from notifications where id = ? and user_id = ?",
                id, userId
        );
        if (affected == 0) {
            throw new BusinessException("通知不存在", 404);
        }
        invalidateUnreadCache(userId);
    }

    private void invalidateUnreadCache(UUID userId) {
        try {
            redis.delete(unreadKey(userId));
        } catch (Exception ignored) {
        }
    }

    private static UUID parseUuid(String raw) {
        try {
            return UUID.fromString(raw);
        } catch (Exception e) {
            throw new BusinessException("通知不存在", 404);
        }
    }

    private String buildTitle(String type, NotifyData d) {
        switch (type) {
            case "like":
                return d.targetTitle() != null
                        ? d.actorName() + " 赞了你的帖子「" + d.targetTitle() + "」"
                        : d.actorName() + " 赞了你";
            case "comment":
                return d.targetTitle() != null
                        ? d.actorName() + " 评论了你的帖子「" + d.targetTitle() + "」"
                        : d.actorName() + " 评论了你";
            case "follow":
                return d.actorName() + " 关注了你";
            case "new_post":
                return d.targetTitle() != null
                        ? d.actorName() + " 发布了新帖「" + d.targetTitle() + "」"
                        : d.actorName() + " 发布了新帖";
            case "system":
                return d.content() != null ? d.content() : "系统通知";
            case "message":
                return d.actorName() + " 发来了私信";
            default:
                return d.actorName() + " 通知你";
        }
    }

    /** 供 WardrobeService 等地方复用的 JSON 序列化（保持 ObjectMapper 单例） */
    public ObjectMapper mapper() { return mapper; }
}

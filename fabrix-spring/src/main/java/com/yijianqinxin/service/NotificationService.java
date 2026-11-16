package com.yijianqinxin.service;

import com.yijianqinxin.common.BusinessException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.UUID;

/**
 * 系统通知服务 —— 对齐 Node 版 notification.service.ts 的 notify()。
 * 写 notifications 表 + 清 Redis 未读缓存；type 是 PG enum 列（notification_type），
 * 走 JdbcTemplate 原生 SQL 以便显式 cast。
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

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
            redis.delete("notif:unread:" + receiverId);
        } catch (Exception e) {
            log.error("[通知] 推送失败 ({} -> {}): {}", type, receiverId, e.getMessage());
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

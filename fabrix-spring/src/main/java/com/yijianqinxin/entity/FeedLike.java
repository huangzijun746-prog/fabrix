package com.yijianqinxin.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * 对应 feed_likes / feed_collects 两张同构表（用户对帖子的点赞/收藏）。
 * mode = 'like' 或 'collect'，由各 Repository 指定表名。
 */
@Entity
@Table(name = "feed_likes")
public class FeedLike {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "feed_item_id", nullable = false)
    private UUID feedItemId;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public UUID getFeedItemId() { return feedItemId; }
    public void setFeedItemId(UUID feedItemId) { this.feedItemId = feedItemId; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
}

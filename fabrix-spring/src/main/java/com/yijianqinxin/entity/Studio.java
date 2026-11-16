package com.yijianqinxin.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * 对应 studios 表。feed 作者身份解析依赖（帖子 author 可能是 user 也可能是 studio）。
 * status 是 PG enum 列（studio_status），只读透传。
 */
@Entity
@Table(name = "studios")
public class Studio {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false, unique = true)
    private UUID userId;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(columnDefinition = "text")
    private String avatar;

    @Column(name = "`desc`", columnDefinition = "text")
    private String desc;

    /** PG enum 列：只读透传，不做 insert/update */
    @Column(length = 20, insertable = false, updatable = false)
    private String status;

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public String getName() { return name; }
    public String getAvatar() { return avatar; }
    public String getDesc() { return desc; }
    public String getStatus() { return status; }
}

package com.yijianqinxin.entity;

import com.fasterxml.jackson.annotation.JsonValue;
import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * 对应 Drizzle schema system_settings 表（value 为 jsonb）。
 */
@Entity
@Table(name = "system_settings")
public class SystemSetting {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "key", length = 100, nullable = false, unique = true)
    private String key;

    /** jsonb 列，按字符串原样读写（Spring Data JPA 3.2 支持 jsonb 直接映射 String） */
    @Column(nullable = false, columnDefinition = "jsonb")
    private String value;

    @Column(columnDefinition = "text")
    private String description;

    @Column(name = "updated_at")
    private OffsetDateTime updatedAt;

    public UUID getId() { return id; }
    public String getKey() { return key; }
    public void setKey(String key) { this.key = key; }
    public String getValue() { return value; }
    public void setValue(String value) { this.value = value; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }
}

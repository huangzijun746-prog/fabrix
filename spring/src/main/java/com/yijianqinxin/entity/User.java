package com.yijianqinxin.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * 对应 Drizzle schema users 表。字段名/类型严格对齐，ddl-auto=validate 做映射校验。
 */
@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(length = 20, unique = true)
    private String phone;

    @Column(length = 50, unique = true)
    private String account;

    @Column(name = "password_hash", length = 255)
    private String passwordHash;

    @Column(length = 50)
    private String nickname;

    @Column(columnDefinition = "text")
    private String avatar;

    @Column(columnDefinition = "text")
    private String bio;

    /** PG enum 列：读写都按字符串透传 */
    @Column(length = 20, insertable = false, updatable = false)
    private String role;

    @Column(name = "last_ip", length = 45)
    private String lastIp;

    @Column(name = "last_adcode", length = 12)
    private String lastAdcode;

    @Column(name = "is_active")
    private Boolean isActive;

    /** 超级管理员：可管理邀请码与其他管理员。由数据库列 is_super_admin 驱动 */
    @Column(name = "is_super_admin", nullable = false)
    private Boolean isSuperAdmin = false;

    private Double height;
    private Double weight;
    private Double bust;
    private Double waist;
    private Double hip;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private OffsetDateTime updatedAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getAccount() { return account; }
    public void setAccount(String account) { this.account = account; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public String getNickname() { return nickname; }
    public void setNickname(String nickname) { this.nickname = nickname; }
    public String getAvatar() { return avatar; }
    public void setAvatar(String avatar) { this.avatar = avatar; }
    public String getBio() { return bio; }
    public void setBio(String bio) { this.bio = bio; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getLastIp() { return lastIp; }
    public void setLastIp(String lastIp) { this.lastIp = lastIp; }
    public String getLastAdcode() { return lastAdcode; }
    public void setLastAdcode(String lastAdcode) { this.lastAdcode = lastAdcode; }
    public Boolean getIsActive() { return isActive; }
    public void setIsActive(Boolean isActive) { this.isActive = isActive; }
    public Boolean getIsSuperAdmin() { return isSuperAdmin; }
    public void setIsSuperAdmin(Boolean isSuperAdmin) { this.isSuperAdmin = isSuperAdmin; }
    public Double getHeight() { return height; }
    public void setHeight(Double height) { this.height = height; }
    public Double getWeight() { return weight; }
    public void setWeight(Double weight) { this.weight = weight; }
    public Double getBust() { return bust; }
    public void setBust(Double bust) { this.bust = bust; }
    public Double getWaist() { return waist; }
    public void setWaist(Double waist) { this.waist = waist; }
    public Double getHip() { return hip; }
    public void setHip(Double hip) { this.hip = hip; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }
}

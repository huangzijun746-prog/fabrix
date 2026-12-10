package com.yijianqinxin.service;

import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.entity.User;
import com.yijianqinxin.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.*;

/**
 * 后台 · 用户管理：列表 / 详情 / 冻结解冻 / 改角色。
 * 业务数据（帖子等）在 AdminContentService，这里只管账号本身。
 */
@Service
public class AdminUserService {

    private static final Set<String> WRITABLE_ROLES = Set.of("user", "admin");

    private final UserRepository userRepo;
    private final StringRedisTemplate redis;
    private final AdminLogService adminLog;

    public AdminUserService(UserRepository userRepo, StringRedisTemplate redis, AdminLogService adminLog) {
        this.userRepo = userRepo;
        this.redis = redis;
        this.adminLog = adminLog;
    }

    /* ── 列表 ───────────────────────────────────── */

    public Map<String, Object> list(String keyword, int page, int pageSize) {
        int p = Math.max(1, page);
        int size = Math.min(100, Math.max(1, pageSize));
        String kw = keyword == null ? "" : keyword.trim();

        List<User> rows = userRepo.adminList(kw, size, (p - 1) * size);
        long total = userRepo.adminCount(kw);

        List<Map<String, Object>> items = new ArrayList<>(rows.size());
        for (User u : rows) items.add(userDto(u));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items);
        result.put("total", total);
        result.put("page", p);
        result.put("pageSize", size);
        result.put("hasMore", (long) (p - 1) * size + rows.size() < total);
        return result;
    }

    public Map<String, Object> detail(String uid) {
        return userDto(findUser(uid));
    }

    /* ── 冻结 / 解冻 ────────────────────────────── */

    @Transactional
    public Map<String, Object> updateStatus(String uid, boolean isActive, String adminUid,
                                            HttpServletRequest request) {
        User user = findUser(uid);
        if (user.getId().toString().equals(adminUid)) {
            throw new BusinessException("不能修改自己的账号状态", 400);
        }
        boolean before = !Boolean.FALSE.equals(user.getIsActive());
        user.setIsActive(isActive);
        user.setUpdatedAt(java.time.OffsetDateTime.now());
        userRepo.save(user);

        // 冻结时立即使所有已签发的 refresh token 失效，不必等 access token 过期
        if (!isActive) {
            bumpRefreshVersion(user.getId());
        }

        adminLog.record(UUID.fromString(adminUid), request, isActive ? "unban_user" : "ban_user",
                "user", user.getId().toString(),
                Map.of("isActive", before), Map.of("isActive", isActive));
        return userDto(user);
    }

    /* ── 改角色 ─────────────────────────────────── */

    @Transactional
    public Map<String, Object> updateRole(String uid, String role, String adminUid, boolean callerSuperAdmin,
                                          HttpServletRequest request) {
        if (!WRITABLE_ROLES.contains(role)) {
            throw new BusinessException("不支持的角色：" + role + "（可设为 user 或 admin）", 400);
        }
        User user = findUser(uid);
        if (user.getId().toString().equals(adminUid)) {
            throw new BusinessException("不能修改自己的角色", 400);
        }
        String before = user.getRole() != null ? user.getRole() : "user";
        if (before.equals(role)) {
            return userDto(user);
        }

        // 管理员之间不能互相提权：把谁设为管理员必须由超级管理员操作
        if ("admin".equals(role) && !callerSuperAdmin) {
            throw new BusinessException("只有超级管理员可以授予管理员角色，请使用邀请码", 403);
        }
        // 降级其他人时同样保护超级管理员
        if ("admin".equals(before) && Boolean.TRUE.equals(user.getIsSuperAdmin())) {
            throw new BusinessException("超级管理员的角色不能被修改", 403);
        }

        // role 是 PG 枚举列，实体映射为只读，必须用原生 SQL 更新（枚举需显式 cast）
        userRepo.updateRole(user.getId(), role);
        // 重新查询，拿到最新实体
        user = userRepo.findById(user.getId()).orElse(user);

        adminLog.record(UUID.fromString(adminUid), request, "update_role",
                "user", user.getId().toString(),
                Map.of("role", before), Map.of("role", role));
        return userDto(user);
    }

    /** 超级管理员授予/撤销超级管理员标记（仅超管可用） */
    @Transactional
    public Map<String, Object> updateSuperAdmin(String uid, boolean superAdmin, String adminUid,
                                                HttpServletRequest request) {
        User user = findUser(uid);
        if (user.getId().toString().equals(adminUid)) {
            throw new BusinessException("不能修改自己的超级管理员标记", 400);
        }
        String role = user.getRole() != null ? user.getRole() : "user";
        if (!"admin".equals(role)) {
            throw new BusinessException("只有管理员才能设为超级管理员", 400);
        }
        boolean before = Boolean.TRUE.equals(user.getIsSuperAdmin());
        user.setIsSuperAdmin(superAdmin);
        user.setUpdatedAt(java.time.OffsetDateTime.now());
        userRepo.save(user);

        adminLog.record(UUID.fromString(adminUid), request,
                superAdmin ? "grant_super_admin" : "revoke_super_admin",
                "user", user.getId().toString(),
                Map.of("isSuperAdmin", before), Map.of("isSuperAdmin", superAdmin));
        return userDto(user);
    }

    /* ── 内部 ───────────────────────────────────── */

    private User findUser(String uid) {
        UUID id;
        try {
            id = UUID.fromString(uid);
        } catch (IllegalArgumentException e) {
            throw new BusinessException("用户不存在", 404);
        }
        return userRepo.findById(id).orElseThrow(() -> new BusinessException("用户不存在", 404));
    }

    /** 递增 refresh 版本号：TokenManager.refresh 用它拒绝旧 refresh token */
    private void bumpRefreshVersion(UUID userId) {
        try {
            String key = "user:refresh_version:" + userId;
            redis.opsForValue().increment(key);
            redis.expire(key, Duration.ofDays(365));
        } catch (Exception ignored) {
            // Redis 不可用时依靠 is_active 检查兜底（鉴权时仍会 403）
        }
    }

    private Map<String, Object> userDto(User u) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId().toString());
        m.put("account", u.getAccount());
        m.put("phone", u.getPhone());
        m.put("nickname", u.getNickname());
        m.put("avatar", u.getAvatar());
        m.put("bio", u.getBio());
        m.put("role", u.getRole() != null ? u.getRole() : "user");
        m.put("isSuperAdmin", Boolean.TRUE.equals(u.getIsSuperAdmin()));
        // 与鉴权逻辑保持一致：只有显式 false 才算冻结
        m.put("isActive", !Boolean.FALSE.equals(u.getIsActive()));
        m.put("lastIp", u.getLastIp());
        m.put("height", u.getHeight());
        m.put("weight", u.getWeight());
        m.put("createdAt", u.getCreatedAt() != null ? u.getCreatedAt().toString() : null);
        return m;
    }
}

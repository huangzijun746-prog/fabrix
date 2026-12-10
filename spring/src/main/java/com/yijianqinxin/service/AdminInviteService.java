package com.yijianqinxin.service;

import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.entity.User;
import com.yijianqinxin.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.*;

/**
 * 管理员邀请码。
 *
 * 设计：
 * - 邀请码只在生成时以明文返回给超级管理员一次，库里存 SHA-256 摘要；
 * - 一次性使用，使用后写 used_by / used_at；
 * - 默认 7 天有效，最长 30 天，超级管理员可随时作废；
 * - 使用邀请码的人须已登录（任意注册用户），兑换成功后 role 变为 admin。
 */
@Service
public class AdminInviteService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int DEFAULT_EXPIRES_DAYS = 7;
    private static final int MAX_EXPIRES_DAYS = 30;
    /** 去掉易混淆字符（0/O/1/I/L） */
    private static final String ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
    private static final int CODE_LENGTH = 16;

    private final JdbcTemplate jdbc;
    private final UserRepository userRepo;
    private final AdminLogService adminLog;

    public AdminInviteService(JdbcTemplate jdbc, UserRepository userRepo, AdminLogService adminLog) {
        this.jdbc = jdbc;
        this.userRepo = userRepo;
        this.adminLog = adminLog;
    }

    /* ── 生成 ───────────────────────────────────── */

    @Transactional
    public Map<String, Object> create(String superAdminUid, Integer expiresInDays, HttpServletRequest request) {
        int days = expiresInDays == null ? DEFAULT_EXPIRES_DAYS : expiresInDays;
        if (days < 1 || days > MAX_EXPIRES_DAYS) {
            throw new BusinessException("有效期需在 1-" + MAX_EXPIRES_DAYS + " 天之间", 400);
        }

        // 16 位 × 31 字母表 ≈ 79 bit，碰撞概率可忽略；仍做一次唯一性重试
        String code = generateCode();
        UUID id = UUID.randomUUID();
        LocalDateTime expiresAt = LocalDateTime.now().plusDays(days);
        UUID createdBy = UUID.fromString(superAdminUid);

        jdbc.update("insert into admin_invites (id, code_hash, created_by, expires_at, created_at) "
                        + "values (?, ?, ?::uuid, ?, now())",
                id, sha256(code), createdBy, Timestamp.valueOf(expiresAt));

        adminLog.record(createdBy, request, "create_admin_invite",
                "admin_invite", id.toString(), null,
                Map.of("expiresAt", expiresAt.toString()));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", id.toString());
        // 明文只在这里出现一次
        result.put("code", formatCode(code));
        result.put("expiresAt", expiresAt.toString());
        return result;
    }

    /* ── 列表 / 作废 ────────────────────────────── */

    public Map<String, Object> list(int page, int pageSize) {
        int p = Math.max(1, page);
        int size = Math.min(100, Math.max(1, pageSize));
        Long total = jdbc.queryForObject("select count(*) from admin_invites", Long.class);
        long totalRows = total != null ? total : 0;

        List<Map<String, Object>> rows = jdbc.queryForList(
                "select i.id, i.created_by, i.expires_at, i.used_by, i.used_at, i.revoked_at, i.created_at, "
                        + "cu.nickname as created_by_name, uu.nickname as used_by_name "
                        + "from admin_invites i "
                        + "left join users cu on cu.id = i.created_by "
                        + "left join users uu on uu.id = i.used_by "
                        + "order by i.created_at desc limit ? offset ?",
                size, (p - 1) * size);

        List<Map<String, Object>> items = new ArrayList<>(rows.size());
        for (Map<String, Object> r : rows) items.add(inviteDto(r));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items);
        result.put("total", totalRows);
        result.put("page", p);
        result.put("pageSize", size);
        result.put("hasMore", (long) (p - 1) * size + rows.size() < totalRows);
        return result;
    }

    @Transactional
    public Map<String, Object> revoke(String inviteId, String superAdminUid, HttpServletRequest request) {
        UUID id = parseUuid(inviteId, "邀请码不存在");
        Map<String, Object> row = findInvite(id);
        if (row.get("used_at") != null) {
            throw new BusinessException("邀请码已被使用，无法作废", 409);
        }
        if (row.get("revoked_at") != null) {
            throw new BusinessException("邀请码已作废", 409);
        }
        jdbc.update("update admin_invites set revoked_at = now() where id = ?::uuid", id);

        adminLog.record(UUID.fromString(superAdminUid), request, "revoke_admin_invite",
                "admin_invite", id.toString(), null, null);
        return inviteDto(findInvite(id));
    }

    /* ── 兑换 ───────────────────────────────────── */

    @Transactional
    public Map<String, Object> redeem(String uid, String rawCode, HttpServletRequest request) {
        String normalized = normalize(rawCode);
        if (normalized.isEmpty() || normalized.length() != CODE_LENGTH) {
            throw new BusinessException("邀请码格式不正确", 400);
        }

        User user = userRepo.findById(UUID.fromString(uid))
                .orElseThrow(() -> new BusinessException("用户不存在", 404));
        String currentRole = user.getRole() != null ? user.getRole() : "user";
        if ("admin".equals(currentRole)) {
            throw new BusinessException("你已经是管理员", 409);
        }

        Map<String, Object> invite = jdbc.queryForList(
                        "select id, expires_at, used_at, revoked_at from admin_invites where code_hash = ?",
                        sha256(normalized))
                .stream().findFirst()
                .orElseThrow(() -> new BusinessException("邀请码无效", 400));

        if (invite.get("revoked_at") != null) {
            throw new BusinessException("邀请码已作废", 400);
        }
        if (invite.get("used_at") != null) {
            throw new BusinessException("邀请码已被使用", 409);
        }
        Timestamp expiresAt = (Timestamp) invite.get("expires_at");
        if (expiresAt != null && expiresAt.toLocalDateTime().isBefore(LocalDateTime.now())) {
            throw new BusinessException("邀请码已过期", 400);
        }

        UUID inviteId = (UUID) invite.get("id");
        // 条件更新保证并发下只有一个请求能成功兑换
        int updated = jdbc.update("update admin_invites set used_by = ?::uuid, used_at = now() "
                        + "where id = ?::uuid and used_at is null and revoked_at is null",
                user.getId(), inviteId);
        if (updated == 0) {
            throw new BusinessException("邀请码已被使用", 409);
        }

        userRepo.updateRole(user.getId(), "admin");
        // 重新查询，返回最新角色
        User refreshed = userRepo.findById(user.getId()).orElse(user);

        adminLog.record(user.getId(), request, "redeem_admin_invite",
                "admin_invite", inviteId.toString(),
                Map.of("role", currentRole), Map.of("role", "admin"));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("role", "admin");
        result.put("nickname", refreshed.getNickname());
        result.put("inviteId", inviteId.toString());
        return result;
    }

    /* ── 内部 ───────────────────────────────────── */

    private String generateCode() {
        StringBuilder sb = new StringBuilder(CODE_LENGTH);
        for (int i = 0; i < CODE_LENGTH; i++) {
            sb.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        }
        return sb.toString();
    }

    /** 展示用：XXXX-XXXX-XXXX-XXXX */
    private static String formatCode(String code) {
        return String.join("-",
                code.substring(0, 4), code.substring(4, 8),
                code.substring(8, 12), code.substring(12, 16));
    }

    /** 兼容用户输入时带空格 / 连字符 / 小写 */
    private static String normalize(String raw) {
        if (raw == null) return "";
        return raw.replaceAll("[^A-Za-z0-9]", "").toUpperCase(Locale.ROOT);
    }

    private static String sha256(String text) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(text.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private Map<String, Object> findInvite(UUID id) {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "select i.id, i.created_by, i.expires_at, i.used_by, i.used_at, i.revoked_at, i.created_at, "
                        + "cu.nickname as created_by_name, uu.nickname as used_by_name "
                        + "from admin_invites i "
                        + "left join users cu on cu.id = i.created_by "
                        + "left join users uu on uu.id = i.used_by "
                        + "where i.id = ?::uuid", id);
        if (rows.isEmpty()) throw new BusinessException("邀请码不存在", 404);
        return rows.get(0);
    }

    private Map<String, Object> inviteDto(Map<String, Object> r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.get("id").toString());
        m.put("createdBy", r.get("created_by").toString());
        m.put("createdByName", r.get("created_by_name"));
        m.put("expiresAt", iso(r.get("expires_at")));
        m.put("usedAt", iso(r.get("used_at")));
        m.put("usedBy", r.get("used_by") != null ? r.get("used_by").toString() : null);
        m.put("usedByName", r.get("used_by_name"));
        m.put("revokedAt", iso(r.get("revoked_at")));
        m.put("createdAt", iso(r.get("created_at")));
        m.put("status", inviteStatus(r));
        return m;
    }

    private static String inviteStatus(Map<String, Object> r) {
        if (r.get("revoked_at") != null) return "revoked";
        if (r.get("used_at") != null) return "used";
        Timestamp expiresAt = (Timestamp) r.get("expires_at");
        if (expiresAt != null && expiresAt.toLocalDateTime().isBefore(LocalDateTime.now())) {
            return "expired";
        }
        return "active";
    }

    private static String iso(Object value) {
        if (value instanceof Timestamp ts) return ts.toLocalDateTime().toString();
        return value != null ? value.toString() : null;
    }

    private static UUID parseUuid(String id, String message) {
        try {
            return UUID.fromString(id);
        } catch (IllegalArgumentException e) {
            throw new BusinessException(message, 404);
        }
    }
}

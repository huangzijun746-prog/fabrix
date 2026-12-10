package com.yijianqinxin.security;

import com.yijianqinxin.entity.User;
import com.yijianqinxin.repository.UserRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;

/**
 * Token 管理中心 —— 逐行为对齐 Node 版 tokenManager：
 *
 * 1. access/refresh JWT 均为 HS256，payload 的 data 字段是
 *    AES-256-CBC(iv:hex + encrypted:hex) 加密的 JSON；
 * 2. access 含 jti + fng(指纹)，refresh 含 jti=ref_xxx + refreshVersion；
 * 3. 黑名单 / refresh_version 均存 Redis，键名与 Node 版完全一致，
 *    因此两套后端可以互相校验对方的 token（迁移期无缝切换）。
 */
@Component
public class TokenManager {

    private final String jwtSecret;
    private final String refreshSecret;
    private final byte[] keyBuffer; // scrypt(encryptionKey, 'static_salt', 32)
    private final StringRedisTemplate redis;
    private final UserRepository userRepository;

    private static final SecureRandom RANDOM = new SecureRandom();

    public TokenManager(@Value("${app.jwt-secret}") String jwtSecret,
                        @Value("${app.refresh-secret}") String refreshSecret,
                        @Value("${app.encryption-key}") String encryptionKey,
                        StringRedisTemplate redis,
                        UserRepository userRepository) {
        this.jwtSecret = jwtSecret;
        this.refreshSecret = refreshSecret;
        // Node 版 crypto.scryptSync(encryptionKey, 'static_salt', 32)
        this.keyBuffer = scrypt(encryptionKey);
        this.redis = redis;
        this.userRepository = userRepository;
    }

    private static byte[] scrypt(String encryptionKey) {
        // 与 Node crypto.scryptSync(encryptionKey, 'static_salt', 32) 输出一致
        //（N=16384, r=8, p=1，Node 默认参数），JDK 无 scrypt，自实现见 ScryptCompat
        return ScryptCompat.scrypt32(encryptionKey.getBytes(StandardCharsets.UTF_8),
                "static_salt".getBytes(StandardCharsets.UTF_8));
    }

    /* ── AES payload ─────────────────────────────── */

    private String encryptPayload(Map<String, Object> payload) {
        try {
            byte[] iv = new byte[16];
            RANDOM.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/CBC/PKCS5Padding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(keyBuffer, "AES"), new IvParameterSpec(iv));
            String json = JsonUtil.toJson(payload);
            byte[] encrypted = cipher.doFinal(json.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(iv) + ":" + HexFormat.of().formatHex(encrypted);
        } catch (Exception e) {
            throw new IllegalStateException("payload encrypt failed", e);
        }
    }

    public Map<String, Object> decryptPayload(String text) {
        try {
            String[] parts = text.split(":");
            byte[] iv = HexFormat.of().parseHex(parts[0]);
            byte[] encrypted = HexFormat.of().parseHex(parts[1]);
            Cipher cipher = Cipher.getInstance("AES/CBC/PKCS5Padding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(keyBuffer, "AES"), new IvParameterSpec(iv));
            byte[] plain = cipher.doFinal(encrypted);
            return JsonUtil.fromJson(new String(plain, StandardCharsets.UTF_8));
        } catch (Exception e) {
            throw new IllegalStateException("payload decrypt failed", e);
        }
    }

    /* ── 签发 ─────────────────────────────────────── */

    public record TokenPair(String accessToken, String refreshToken) {}

    public TokenPair generateToken(HttpServletRequest request, String uid, String role,
                                   long accessExpire, long refreshExpire) {
        String fingerprint = fingerprint(request);
        String accessJti = UUID.randomUUID().toString();
        long now = System.currentTimeMillis() / 1000;

        String refreshVersionStr = redis.opsForValue().get("user:refresh_version:" + uid);
        long refreshVersion = refreshVersionStr != null ? Long.parseLong(refreshVersionStr) : 0;

        Map<String, Object> accessData = new java.util.HashMap<>();
        accessData.put("uid", uid);
        accessData.put("role", role);
        accessData.put("fng", fingerprint);
        accessData.put("jti", accessJti);

        String accessToken = Jwts.builder()
                .claim("data", encryptPayload(accessData))
                .claim("exp", now + accessExpire)
                .claim("iat", now)
                .signWith(Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8)),
                        SignatureAlgorithm.HS256)
                .compact();

        Map<String, Object> refreshData = new java.util.HashMap<>();
        refreshData.put("jti", "ref_" + accessJti);
        refreshData.put("userId", uid);
        refreshData.put("role", role);
        refreshData.put("refreshVersion", refreshVersion);

        String refreshToken = Jwts.builder()
                .claim("data", encryptPayload(refreshData))
                .claim("exp", now + refreshExpire)
                .claim("iat", now)
                .signWith(Keys.hmacShaKeyFor(refreshSecret.getBytes(StandardCharsets.UTF_8)),
                        SignatureAlgorithm.HS256)
                .compact();

        return new TokenPair(accessToken, refreshToken);
    }

    /* ── 校验 ─────────────────────────────────────── */

    public record JwtPayload(String uid, String role, String jti, Long exp) {}

    /** 校验 access token；无效/过期/黑名单抛 BusinessException(401) */
    public JwtPayload authenticate(String token) {
        String data = verifySignature(token, jwtSecret);
        Map<String, Object> payload = decryptPayload(data);
        String jti = str(payload.get("jti"));
        if (jti != null && redis.hasKey("blacklist:" + jti)) {
            throw new com.yijianqinxin.common.BusinessException("已失效", 401);
        }
        return new JwtPayload(str(payload.get("uid")), str(payload.get("role")), jti, null);
    }

    public record RefreshResult(TokenPair tokens, String userId, String role) {}

    /** 用 refreshToken 换新 token；无效返回 null（调用方返回 401） */
    public RefreshResult refresh(HttpServletRequest request, String refreshToken) {
        try {
            String data = verifySignature(refreshToken, refreshSecret);
            Map<String, Object> payload = decryptPayload(data);
            String userId = str(payload.get("userId"));
            if (userId == null) return null;

            String saved = redis.opsForValue().get("user:refresh_version:" + userId);
            if (saved != null) {
                long tokenVersion = payload.get("refreshVersion") instanceof Number n
                        ? n.longValue() : 0;
                if (Long.parseLong(saved) > tokenVersion) return null;
            }

            User user = userRepository.findById(java.util.UUID.fromString(userId)).orElse(null);
            if (user == null) return null;

            String role = user.getRole() != null ? user.getRole() : "user";
            // 账号被冻结时不再续签，前端收到 401 后清理登录态（管理员豁免）
            if (!"admin".equals(role) && Boolean.FALSE.equals(user.getIsActive())) return null;

            TokenPair pair = generateToken(request, userId, role, 1800, 3600 * 24);
            return new RefreshResult(pair, user.getId().toString(), role);
        } catch (Exception e) {
            return null;
        }
    }

    /** 登出：把当前 access token 的 jti 拉黑（剩余 TTL） */
    public void invalidateUser(String token, String uid) {
        try {
            Claims claims = parse(token, jwtSecret);
            String data = claims.get("data", String.class);
            Map<String, Object> payload = decryptPayload(data);
            String jti = str(payload.get("jti"));
            if (jti != null) {
                Number exp = (Number) claims.get("exp", Number.class);
                long ttl = (exp != null ? exp.longValue() : 0) - System.currentTimeMillis() / 1000;
                if (ttl > 0) {
                    redis.opsForValue().set("blacklist:" + jti, "1", Duration.ofSeconds(ttl));
                }
            }
        } catch (Exception ignored) {
            // 与 Node 版一致：登出时 token 已失效也不报错
        }
    }

    /* ── 内部 ─────────────────────────────────────── */

    private String verifySignature(String token, String secret) {
        try {
            return parse(token, secret).get("data", String.class);
        } catch (io.jsonwebtoken.ExpiredJwtException e) {
            throw new com.yijianqinxin.common.BusinessException("Token已过期", 401);
        } catch (Exception e) {
            throw new com.yijianqinxin.common.BusinessException("无效Token", 401);
        }
    }

    private Claims parse(String token, String secret) {
        return Jwts.parserBuilder()
                .setSigningKey(Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8)))
                .build()
                .parseClaimsJws(token)
                .getBody();
    }

    private String fingerprint(HttpServletRequest request) {
        String ua = request.getHeader("user-agent");
        String lang = request.getHeader("accept-language");
        String components = (ua != null ? ua : "") + "|" + (lang != null ? lang : "");
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256")
                            .digest(components.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private String str(Object o) {
        return o != null ? o.toString() : null;
    }
}

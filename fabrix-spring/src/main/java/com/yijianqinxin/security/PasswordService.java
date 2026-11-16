package com.yijianqinxin.security;

import org.springframework.stereotype.Component;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.HexFormat;

/**
 * 密码哈希 —— 对齐 Node 版 utils/password.ts 的 scrypt(salt, hash, 64) 格式：
 * 存储格式 "salt:hash"（hex）。迁移期必须能校验 Node 后端注册的账号密码。
 */
@Component
public class PasswordService {

    private static final SecureRandom RANDOM = new SecureRandom();

    /** 生成 scrypt 加盐哈希，格式：salt:hash（hex） */
    public String hash(String password) {
        byte[] salt = new byte[16];
        RANDOM.nextBytes(salt);
        byte[] hash = scrypt64(password.getBytes(StandardCharsets.UTF_8), salt);
        return HexFormat.of().formatHex(salt) + ":" + HexFormat.of().formatHex(hash);
    }

    /** 校验密码是否与存储的哈希匹配（恒定时间比较） */
    public boolean verify(String password, String stored) {
        if (stored == null || stored.isEmpty()) return false;
        String[] parts = stored.split(":");
        if (parts.length != 2) return false;
        try {
            byte[] salt = HexFormat.of().parseHex(parts[0]);
            byte[] storedHash = HexFormat.of().parseHex(parts[1]);
            byte[] computed = scrypt64(password.getBytes(StandardCharsets.UTF_8), salt);
            return MessageDigest.isEqual(computed, storedHash);
        } catch (Exception e) {
            return false;
        }
    }

    private byte[] scrypt64(byte[] password, byte[] salt) {
        return ScryptCompat.scrypt(password, salt, 16384, 8, 1, 64);
    }
}

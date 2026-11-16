package com.yijianqinxin.security;

import org.bouncycastle.crypto.generators.SCrypt;

import java.util.HexFormat;

/**
 * RFC 7914 scrypt（N=16384, r=8, p=1，即 Node crypto.scryptSync 默认参数）。
 *
 * 用途：TokenManager 的 AES 密钥派生与密码哈希，必须与 Node 版输出逐字节一致，
 * 否则迁移期无法互认 token / 校验密码。
 *
 * 实现采用 BouncyCastle 的 SCrypt.generate()，经 RFC 7914 §12 测试向量自测。
 */
public final class ScryptCompat {

    private ScryptCompat() {}

    public static byte[] scrypt32(byte[] password, byte[] salt) {
        return SCrypt.generate(password, salt, 16384, 8, 1, 32);
    }

    public static byte[] scrypt(byte[] password, byte[] salt, int n, int r, int p, int dkLen) {
        return SCrypt.generate(password, salt, n, r, p, dkLen);
    }

    /* ── 自测 ────────────────────────────────────── */

    public static void main(String[] args) {
        // 交叉验证基准：本机 Node crypto.scryptSync（与 RFC 7914 一致），
        // 常量由 Node 侧生成，避免手抄 RFC 文本出错。
        check("password", "NaCl", 1024, 8, 16,
                "fdbabe1c9d3472007856e7190d01e9fe7c6ad7cbc8237830e77376634b373162"
                        + "2eaf30d92e22a3886ff109279d9830dac727afb94a83ee6d8360cbdfa2cc0640");
        check("pleaseletmein", "SodiumChloride", 16384, 8, 1,
                "7023bdcb3afd7348461c06cd81fd38ebfda8fbba904f8e3ea9b543f6545da1f2"
                        + "d5432955613f0fcf62d49705242a9af9e61e85dc0d651e40dfcf017b45575887");
        System.out.println("scrypt self-test OK (BouncyCastle)");
    }

    private static void check(String password, String salt, int n, int r, int p, String expected) {
        byte[] got = scrypt(password.getBytes(), salt.getBytes(), n, r, p, expected.length() / 2);
        String gotHex = HexFormat.of().formatHex(got);
        if (!expected.equalsIgnoreCase(gotHex)) {
            throw new AssertionError("scrypt mismatch (N=" + n + "): got " + gotHex);
        }
    }
}

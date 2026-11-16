package com.yijianqinxin.service;

import com.yijianqinxin.common.BusinessException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.TreeMap;

/**
 * 对象存储上传服务（阿里云 OSS）—— 对齐 Node 版 src/services/upload.service.ts。
 * 使用 OSS V1 签名直接 PUT Object，无需额外 SDK 依赖。
 * 上传对象默认带 x-oss-object-acl: public-read，保证前端可直接访问。
 */
@Service
public class UploadService {

    private static final Logger log = LoggerFactory.getLogger(UploadService.class);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    private final String accessKeyId;
    private final String accessKeySecret;
    private final String bucket;
    private final String endpoint;
    private final String dir;
    private final String objectAcl;
    private final String publicBaseUrl;

    public UploadService(
            @Value("${OSS_ACCESS_KEY_ID:}") String accessKeyId,
            @Value("${OSS_ACCESS_KEY_SECRET:}") String accessKeySecret,
            @Value("${OSS_BUCKET:}") String bucket,
            @Value("${OSS_REGION:}") String region,
            @Value("${OSS_ENDPOINT:}") String endpointEnv,
            @Value("${OSS_DIR:uploads}") String dir,
            @Value("${OSS_OBJECT_ACL:}") String objectAcl,
            @Value("${OSS_PUBLIC_BASE_URL:}") String publicBaseUrl) {
        this.accessKeyId = accessKeyId;
        this.accessKeySecret = accessKeySecret;
        this.bucket = bucket;
        this.endpoint = resolveEndpoint(region, endpointEnv);
        this.dir = stripSlashes(dir);
        this.objectAcl = objectAcl == null ? "" : objectAcl.trim();
        this.publicBaseUrl = publicBaseUrl == null ? "" : publicBaseUrl.trim().replaceAll("/+$", "");
    }

    /**
     * 上传一个文件（multipart 表单里的 file part），返回公网 URL。
     */
    public String upload(byte[] body, String filename, String contentType) {
        if (accessKeyId.isEmpty() || accessKeySecret.isEmpty() || bucket.isEmpty() || endpoint.isEmpty()) {
            throw new BusinessException(
                    "OSS 未配置（需要 OSS_ACCESS_KEY_ID / OSS_ACCESS_KEY_SECRET / OSS_BUCKET / OSS_REGION）", 500);
        }

        String key = buildObjectKey(filename);
        String type = contentType != null && !contentType.isEmpty() ? contentType : "application/octet-stream";
        String date = java.time.format.DateTimeFormatter.RFC_1123_DATE_TIME
                .format(java.time.ZonedDateTime.now(java.time.ZoneOffset.UTC));

        // 可选的 x-oss-* 头（如 OSS_OBJECT_ACL=public-read）；
        // 若 Bucket 开启了「阻止公共访问」则不要设置，改为把 Bucket 设为公共读。
        TreeMap<String, String> ossHeaders = new TreeMap<>();
        if (!objectAcl.isEmpty()) {
            ossHeaders.put("x-oss-object-acl", objectAcl);
        }
        StringBuilder canonicalOssHeaders = new StringBuilder();
        for (var e : ossHeaders.entrySet()) {
            canonicalOssHeaders.append(e.getKey().toLowerCase(Locale.ROOT)).append(':')
                    .append(e.getValue()).append('\n');
        }

        try {
            // OSS V1 签名
            String stringToSign = "PUT\n\n" + type + "\n" + date + "\n"
                    + canonicalOssHeaders + "/" + bucket + "/" + key;
            String signature = hmacSha1Base64(accessKeySecret, stringToSign);

            String objectUrl = "https://" + bucket + "." + endpoint + "/" + encUri(key);

            HttpRequest.Builder builder = HttpRequest.newBuilder()
                    .uri(URI.create(objectUrl))
                    .header("Authorization", "OSS " + accessKeyId + ":" + signature)
                    .header("Content-Type", type)
                    .header("Date", date)
                    .PUT(HttpRequest.BodyPublishers.ofByteArray(body));
            ossHeaders.forEach(builder::header);

            HttpResponse<String> res = http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() < 200 || res.statusCode() >= 300) {
                log.error("OSS 上传失败 status={} body={}", res.statusCode(), res.body());
                throw new BusinessException("图片上传失败 (" + res.statusCode() + ")", 500);
            }

            log.info("OSS 上传成功 key={} bucket={}", key, bucket);
            String base = !publicBaseUrl.isEmpty() ? publicBaseUrl : "https://" + bucket + "." + endpoint;
            return base + "/" + key;
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("OSS 上传异常", e);
            throw new BusinessException("图片上传失败", 500);
        }
    }

    /* ── 内部 ───────────────────────────────── */

    private static String resolveEndpoint(String region, String endpointEnv) {
        String ep = endpointEnv == null ? "" : endpointEnv.trim();
        if (!ep.isEmpty()) return ep;
        String r = region == null ? "" : region.trim();
        if (r.isEmpty()) return "";
        return r.startsWith("oss-") ? r + ".aliyuncs.com" : "oss-" + r + ".aliyuncs.com";
    }

    private String buildObjectKey(String filename) {
        String ext = ".png";
        if (filename != null) {
            int dot = filename.lastIndexOf('.');
            if (dot >= 0 && filename.substring(dot + 1).matches("[a-zA-Z0-9]+")) {
                ext = "." + filename.substring(dot + 1).toLowerCase(Locale.ROOT);
            }
        }
        byte[] rand = new byte[6];
        RANDOM.nextBytes(rand);
        String name = System.currentTimeMillis() + "-" + HexFormat.of().formatHex(rand) + ext;
        return dir.isEmpty() ? name : dir + "/" + name;
    }

    private static String stripSlashes(String v) {
        String t = v == null ? "" : v.trim();
        while (t.startsWith("/")) t = t.substring(1);
        while (t.endsWith("/")) t = t.substring(0, t.length() - 1);
        return t;
    }

    /** JS encodeURI：不转义字母数字和 ;/?:@&=+$,-_.!~*'() */
    private static String encUri(String s) {
        StringBuilder sb = new StringBuilder();
        for (byte b : s.getBytes(StandardCharsets.UTF_8)) {
            char c = (char) (b & 0xff);
            if (Character.isLetterOrDigit(c) || ";/?:@&=+$,-_.!~*'()".indexOf(c) >= 0) {
                sb.append(c);
            } else {
                sb.append('%').append(String.format("%02X", b));
            }
        }
        return sb.toString();
    }

    private static String hmacSha1Base64(String secret, String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA1");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA1"));
        return Base64.getEncoder().encodeToString(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
    }
}

package com.yijianqinxin.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.entity.SystemSetting;
import com.yijianqinxin.repository.SettingsRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * 系统设置读写。
 *
 * 读取侧（getBoolean）供业务判断开关；写入侧只开放后台白名单内的键，
 * 避免通过接口写入任意配置。值统一以 jsonb 存。
 */
@Service
public class SettingsService {

    /** 后台可修改的设置键（均可在后台「系统设置」页编辑） */
    public static final Set<String> WRITABLE_KEYS = Set.of(
            "registration_enabled", "site_name", "site_description");

    private final SettingsRepository settingsRepository;
    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    public SettingsService(SettingsRepository settingsRepository, JdbcTemplate jdbc, ObjectMapper objectMapper) {
        this.settingsRepository = settingsRepository;
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
    }

    /** 读取布尔开关；键不存在或无法解析时返回 defaultValue */
    public boolean getBoolean(String key, boolean defaultValue) {
        return settingsRepository.findByKey(key)
                .map(SystemSetting::getValue)
                .map(this::parseBoolean)
                .orElse(defaultValue);
    }

    /** 是否开放注册 */
    public boolean isRegistrationEnabled() {
        return getBoolean("registration_enabled", true);
    }

    /** 后台读取当前设置（只返回白名单内的键，缺省值按业务默认填充） */
    public Map<String, Object> adminSettings() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("registrationEnabled", isRegistrationEnabled());
        m.put("siteName", getText("site_name", "衣见倾心"));
        m.put("siteDescription", getText("site_description", ""));
        return m;
    }

    /** 后台修改设置：只允许白名单键；jsonb 用 json 字面量写入 */
    public Map<String, Object> update(String key, Object value, UUID adminId, HttpServletRequest request,
                                      AdminLogService adminLog) {
        if (!WRITABLE_KEYS.contains(key)) {
            throw new BusinessException("不支持的设置项：" + key, 400);
        }
        String json = toJsonLiteral(value);

        // 记录旧值用于审计
        Object before = adminSettings().get(camel(key));
        jdbc.update("insert into system_settings (id, key, value, updated_at) values (gen_random_uuid(), ?, ?::jsonb, now()) "
                        + "on conflict (key) do update set value = excluded.value, updated_at = now()",
                key, json);

        adminLog.record(adminId, request, "update_setting", "system_setting", key,
                Map.of("value", before == null ? "null" : before),
                Map.of("value", value));
        return adminSettings();
    }

    private String getText(String key, String fallback) {
        return settingsRepository.findByKey(key)
                .map(SystemSetting::getValue)
                .map(raw -> {
                    try {
                        JsonNode node = objectMapper.readTree(raw);
                        return node.isTextual() ? node.textValue() : raw;
                    } catch (Exception e) {
                        return raw;
                    }
                })
                .orElse(fallback);
    }

    private boolean parseBoolean(String raw) {
        if (raw == null) return true;
        try {
            JsonNode node = objectMapper.readTree(raw);
            if (node.isBoolean()) return node.booleanValue();
            if (node.isTextual()) return Boolean.parseBoolean(node.textValue());
        } catch (Exception ignored) {
            // 非 JSON 文本，按普通字符串处理
        }
        return Boolean.parseBoolean(raw.trim());
    }

    private String toJsonLiteral(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            throw new BusinessException("设置值序列化失败", 400);
        }
    }

    private static String camel(String key) {
        return switch (key) {
            case "registration_enabled" -> "registrationEnabled";
            case "site_name" -> "siteName";
            case "site_description" -> "siteDescription";
            default -> key;
        };
    }
}

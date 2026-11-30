package com.yijianqinxin.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yijianqinxin.common.ApiResponse;
import com.yijianqinxin.entity.SystemSetting;
import com.yijianqinxin.repository.SettingsRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 系统设置 —— 对齐 Node 版 settings.controller.ts：
 * GET /api/v1/settings/public 返回 { code: 0, data: {...} }（注意：这是
 * 前端少数不走 resOk 包装的接口，结构保持原样）。
 */
@RestController
@RequestMapping("/api/v1/settings")
public class SettingsController {

    private static final List<String> PUBLIC_KEYS = List.of(
            "site_name", "site_logo", "site_description", "registration_enabled", "banners");

    private final SettingsRepository settingsRepository;
    private final ObjectMapper objectMapper;

    public SettingsController(SettingsRepository settingsRepository, ObjectMapper objectMapper) {
        this.settingsRepository = settingsRepository;
        this.objectMapper = objectMapper;
    }

    @GetMapping("/public")
    public Map<String, Object> publicSettings() {
        Map<String, Object> result = new LinkedHashMap<>();
        for (SystemSetting setting : settingsRepository.findByKeyIn(PUBLIC_KEYS)) {
            result.put(setting.getKey(), parseValue(setting.getValue()));
        }
        return Map.of("code", 0, "data", result);
    }

    private Object parseValue(String raw) {
        try {
            JsonNode node = objectMapper.readTree(raw);
            return objectMapper.convertValue(node, Object.class);
        } catch (Exception e) {
            return raw; // 非 JSON 字符串原样返回
        }
    }
}

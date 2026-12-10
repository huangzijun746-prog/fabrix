package com.yijianqinxin.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.yijianqinxin.entity.AdminLog;
import com.yijianqinxin.repository.AdminLogRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.UUID;

/**
 * 后台操作审计 —— 写 admin_logs。
 * 审计失败绝不能影响主流程：写入异常只记日志（对齐仓库内其他 fire-and-forget 写法）。
 */
@Service
public class AdminLogService {

    private static final Logger log = LoggerFactory.getLogger(AdminLogService.class);

    private final AdminLogRepository logRepo;
    private final ObjectMapper mapper;

    public AdminLogService(AdminLogRepository logRepo, ObjectMapper mapper) {
        this.logRepo = logRepo;
        this.mapper = mapper;
    }

    public void record(UUID adminId, HttpServletRequest request, String action,
                       String targetType, String targetId,
                       Map<String, Object> oldValue, Map<String, Object> newValue) {
        try {
            AdminLog entry = new AdminLog();
            entry.setAdminId(adminId);
            entry.setAction(action);
            entry.setTargetType(targetType);
            entry.setTargetId(targetId);
            entry.setOldValue(oldValue != null ? mapper.writeValueAsString(oldValue) : null);
            entry.setNewValue(newValue != null ? mapper.writeValueAsString(newValue) : null);
            entry.setIp(clientIp(request));
            entry.setUserAgent(request != null ? request.getHeader("user-agent") : null);
            logRepo.save(entry);
        } catch (Exception e) {
            log.warn("[admin-log] 审计写入失败 action={} target={}:{} -> {}", action, targetType, targetId, e.getMessage());
        }
    }

    private static String clientIp(HttpServletRequest request) {
        if (request == null) return null;
        String fwd = request.getHeader("x-forwarded-for");
        if (fwd != null) {
            String first = fwd.split(",")[0].trim();
            if (!first.isEmpty()) return first;
        }
        String real = request.getHeader("x-real-ip");
        return real != null && !real.isEmpty() ? real : request.getRemoteAddr();
    }
}

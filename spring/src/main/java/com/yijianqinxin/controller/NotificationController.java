package com.yijianqinxin.controller;

import com.yijianqinxin.common.ApiResponse;
import com.yijianqinxin.security.AuthRequired;
import com.yijianqinxin.service.NotificationService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

/**
 * 站内通知控制器 —— 提供未读数、通知列表分页查询、标记已读与删除接口。
 */
@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    private static UUID uid(HttpServletRequest request) {
        return UUID.fromString((String) request.getAttribute("uid"));
    }

    @GetMapping("/unread-count")
    @AuthRequired
    public ApiResponse<Map<String, Long>> getUnreadCount(HttpServletRequest request) {
        long count = notificationService.getUnreadCount(uid(request));
        return ApiResponse.ok(Map.of("count", count), "获取未读数成功");
    }

    @GetMapping
    @AuthRequired
    public ApiResponse<Map<String, Object>> list(
            HttpServletRequest request,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "pageSize", defaultValue = "20") int pageSize,
            @RequestParam(value = "filter", defaultValue = "all") String filter) {
        Map<String, Object> data = notificationService.listNotifications(uid(request), page, pageSize, filter);
        return ApiResponse.ok(data, "获取通知列表成功");
    }

    @PatchMapping("/{id}/read")
    @AuthRequired
    public ApiResponse<Void> markRead(HttpServletRequest request, @PathVariable String id) {
        notificationService.markAsRead(uid(request), id);
        return ApiResponse.ok(null, "已标记为已读");
    }

    @PostMapping("/read-all")
    @AuthRequired
    public ApiResponse<Map<String, Integer>> markAllRead(HttpServletRequest request) {
        int updated = notificationService.markAllAsRead(uid(request));
        return ApiResponse.ok(Map.of("updated", updated), "已全部标记为已读");
    }

    @DeleteMapping("/{id}")
    @AuthRequired
    public ApiResponse<Void> delete(HttpServletRequest request, @PathVariable String id) {
        notificationService.deleteNotification(uid(request), id);
        return ApiResponse.ok(null, "删除成功");
    }
}

package com.yijianqinxin.controller;

import com.yijianqinxin.common.ApiResponse;
import com.yijianqinxin.dto.AdminDtos.*;
import com.yijianqinxin.security.RequireRole;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

/**
 * 后台管理接口 —— 仅管理员可访问。
 * 类级 @RequireRole("admin") 对全部方法生效；鉴权时以数据库 users.role 为准。
 */
@RestController
@RequestMapping("/api/v1/admin")
@RequireRole("admin")
public class AdminController {

    private final com.yijianqinxin.service.AdminUserService userService;
    private final com.yijianqinxin.service.AdminContentService contentService;
    private final com.yijianqinxin.service.ReportService reportService;
    private final com.yijianqinxin.service.AdminInviteService inviteService;
    private final com.yijianqinxin.service.AdminLogQueryService logQueryService;
    private final com.yijianqinxin.service.SettingsService settingsService;
    private final com.yijianqinxin.service.AdminLogService adminLogService;

    public AdminController(com.yijianqinxin.service.AdminUserService userService,
                           com.yijianqinxin.service.AdminContentService contentService,
                           com.yijianqinxin.service.ReportService reportService,
                           com.yijianqinxin.service.AdminInviteService inviteService,
                           com.yijianqinxin.service.AdminLogQueryService logQueryService,
                           com.yijianqinxin.service.SettingsService settingsService,
                           com.yijianqinxin.service.AdminLogService adminLogService) {
        this.userService = userService;
        this.contentService = contentService;
        this.reportService = reportService;
        this.inviteService = inviteService;
        this.logQueryService = logQueryService;
        this.settingsService = settingsService;
        this.adminLogService = adminLogService;
    }

    private static String uid(HttpServletRequest request) {
        return (String) request.getAttribute("uid");
    }

    private static boolean superAdmin(HttpServletRequest request) {
        return Boolean.TRUE.equals(request.getAttribute("superAdmin"));
    }

    /* ── 身份自检 ───────────────────────────────── */

    @GetMapping("/me")
    public ApiResponse<Map<String, Object>> me(HttpServletRequest request) {
        Map<String, Object> data = new java.util.LinkedHashMap<>();
        data.put("id", request.getAttribute("uid"));
        data.put("role", request.getAttribute("role"));
        data.put("superAdmin", superAdmin(request));
        var user = (com.yijianqinxin.entity.User) request.getAttribute("user");
        if (user != null) {
            data.put("nickname", user.getNickname());
            data.put("avatar", user.getAvatar());
            data.put("account", user.getAccount());
        }
        return ApiResponse.ok(data, "管理员身份校验通过");
    }

    /* ── 用户管理 ───────────────────────────────── */

    @GetMapping("/users")
    public ApiResponse<Map<String, Object>> listUsers(
            @RequestParam(value = "keyword", required = false) String keyword,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "pageSize", defaultValue = "20") int pageSize) {
        return ApiResponse.ok(userService.list(keyword, page, pageSize), "获取用户列表成功");
    }

    @GetMapping("/users/{id}")
    public ApiResponse<Map<String, Object>> getUser(@PathVariable String id) {
        return ApiResponse.ok(userService.detail(id), "获取用户成功");
    }

    @PatchMapping("/users/{id}/status")
    public ApiResponse<Map<String, Object>> updateUserStatus(
            HttpServletRequest request, @PathVariable String id,
            @Valid @RequestBody UpdateUserStatusRequest body) {
        Map<String, Object> data = userService.updateStatus(id, body.isActive(), uid(request), request);
        return ApiResponse.ok(data, body.isActive() ? "已解冻" : "已冻结");
    }

    @PatchMapping("/users/{id}/role")
    public ApiResponse<Map<String, Object>> updateUserRole(
            HttpServletRequest request, @PathVariable String id,
            @Valid @RequestBody UpdateUserRoleRequest body) {
        Map<String, Object> data = userService.updateRole(id, body.role(), uid(request),
                superAdmin(request), request);
        return ApiResponse.ok(data, "角色已更新");
    }

    @PatchMapping("/users/{id}/super-admin")
    public ApiResponse<Map<String, Object>> updateSuperAdmin(
            HttpServletRequest request, @PathVariable String id,
            @Valid @RequestBody UpdateSuperAdminRequest body) {
        Map<String, Object> data = userService.updateSuperAdmin(id, body.enabled(), uid(request), request);
        return ApiResponse.ok(data, body.enabled() ? "已设为超级管理员" : "已撤销超级管理员");
    }

    /* ── 内容审核（帖子） ───────────────────────── */

    @GetMapping("/feed/items")
    public ApiResponse<Map<String, Object>> listFeedItems(
            @RequestParam(value = "keyword", required = false) String keyword,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "pageSize", defaultValue = "20") int pageSize) {
        return ApiResponse.ok(contentService.listPosts(keyword, page, pageSize), "获取内容列表成功");
    }

    @PatchMapping("/feed/items/{id}")
    public ApiResponse<Map<String, Object>> updateFeedItem(
            HttpServletRequest request, @PathVariable String id,
            @Valid @RequestBody UpdateFeedItemRequest body) {
        Map<String, Object> data = contentService.updatePost(id, body.hidden(), body.deleted(), uid(request), request);
        return ApiResponse.ok(data, "内容状态已更新");
    }

    /* ── 内容审核（评论） ───────────────────────── */

    @GetMapping("/comments")
    public ApiResponse<Map<String, Object>> listComments(
            @RequestParam(value = "keyword", required = false) String keyword,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "pageSize", defaultValue = "20") int pageSize) {
        return ApiResponse.ok(contentService.listComments(keyword, page, pageSize), "获取评论列表成功");
    }

    @GetMapping("/feed/items/{id}/comments")
    public ApiResponse<Map<String, Object>> listPostComments(
            @PathVariable String id,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "pageSize", defaultValue = "20") int pageSize) {
        return ApiResponse.ok(contentService.listCommentsOfPost(id, page, pageSize), "获取评论成功");
    }

    @PatchMapping("/comments/{id}")
    public ApiResponse<Map<String, Object>> deleteComment(
            HttpServletRequest request, @PathVariable String id,
            @RequestParam(value = "deleted", defaultValue = "true") boolean deleted) {
        return ApiResponse.ok(contentService.updateComment(id, deleted, uid(request), request),
                deleted ? "评论已删除" : "评论已恢复");
    }

    /* ── 管理员邀请码（仅超级管理员） ───────────── */

    @GetMapping("/invites")
    @RequireRole(value = "admin", superAdmin = true)
    public ApiResponse<Map<String, Object>> listInvites(
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "pageSize", defaultValue = "20") int pageSize) {
        return ApiResponse.ok(inviteService.list(page, pageSize), "获取邀请码列表成功");
    }

    @PostMapping("/invites")
    @RequireRole(value = "admin", superAdmin = true)
    public ApiResponse<Map<String, Object>> createInvite(
            HttpServletRequest request,
            @RequestBody(required = false) CreateInviteRequest body) {
        Integer days = body != null ? body.expiresInDays() : null;
        Map<String, Object> data = inviteService.create(uid(request), days, request);
        return ApiResponse.ok(data, "邀请码已生成，仅显示这一次");
    }

    @PostMapping("/invites/{id}/revoke")
    @RequireRole(value = "admin", superAdmin = true)
    public ApiResponse<Map<String, Object>> revokeInvite(
            HttpServletRequest request, @PathVariable String id) {
        return ApiResponse.ok(inviteService.revoke(id, uid(request), request), "邀请码已作废");
    }

    /* ── 操作日志 ───────────────────────────────── */

    @GetMapping("/logs")
    public ApiResponse<Map<String, Object>> listLogs(
            @RequestParam(value = "keyword", required = false) String keyword,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "pageSize", defaultValue = "20") int pageSize) {
        return ApiResponse.ok(logQueryService.list(keyword, page, pageSize), "获取操作日志成功");
    }

    /* ── 系统设置 ───────────────────────────────── */

    @GetMapping("/settings")
    public ApiResponse<Map<String, Object>> getSettings() {
        return ApiResponse.ok(settingsService.adminSettings(), "获取系统设置成功");
    }

    @PatchMapping("/settings/{key}")
    public ApiResponse<Map<String, Object>> updateSetting(
            HttpServletRequest request, @PathVariable String key,
            @RequestBody UpdateSettingRequest body) {
        Map<String, Object> data = settingsService.update(
                key, body.value(), UUID.fromString(uid(request)), request, adminLogService);
        return ApiResponse.ok(data, "设置已更新");
    }

    /* ── 举报 ───────────────────────────────────── */

    @GetMapping("/reports")
    public ApiResponse<Map<String, Object>> listReports(
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "pageSize", defaultValue = "20") int pageSize) {
        return ApiResponse.ok(reportService.list(status, page, pageSize), "获取举报列表成功");
    }

    @PatchMapping("/reports/{id}")
    public ApiResponse<Map<String, Object>> handleReport(
            HttpServletRequest request, @PathVariable String id,
            @Valid @RequestBody HandleReportRequest body) {
        Map<String, Object> data = reportService.handle(id, body.status(), body.action(), uid(request), request);
        return ApiResponse.ok(data, "举报已处理");
    }
}

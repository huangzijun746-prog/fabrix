package com.yijianqinxin.controller;

import com.yijianqinxin.common.ApiResponse;
import com.yijianqinxin.dto.UserDtos.*;
import com.yijianqinxin.security.AuthRequired;
import com.yijianqinxin.security.AuthInterceptor;
import com.yijianqinxin.security.OptionalAuth;
import com.yijianqinxin.security.TokenManager;
import com.yijianqinxin.service.UsersService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * 用户控制器 —— 路由对齐 Node 版 user.controller.ts。
 * 全部挂在 /api/v1/users 前缀下。
 */
@RestController
@RequestMapping("/api/v1/users")
public class UserController {

    private final UsersService usersService;
    private final TokenManager tokenManager;
    private final com.yijianqinxin.service.ReportService reportService;
    private final com.yijianqinxin.service.AdminInviteService inviteService;

    public UserController(UsersService usersService, TokenManager tokenManager,
                          com.yijianqinxin.service.ReportService reportService,
                          com.yijianqinxin.service.AdminInviteService inviteService) {
        this.usersService = usersService;
        this.tokenManager = tokenManager;
        this.reportService = reportService;
        this.inviteService = inviteService;
    }

    private String uid(HttpServletRequest request) {
        return (String) request.getAttribute("uid");
    }

    /** 虚拟验证码：前端生成后上报，服务端仅缓存用于登录或找回密码校验 */
    @PostMapping("/otp/virtual")
    public ApiResponse<Map<String, String>> storeVirtualCode(@Valid @RequestBody VirtualCodeRequest body) {
        usersService.storeVirtualCode(body.phone(), body.code(), body.type());
        return ApiResponse.ok(Map.of("phone", body.phone()), "虚拟验证码已生成");
    }

    /** 验证码登录/注册 */
    @PostMapping
    public ApiResponse<Map<String, Object>> create(@Valid @RequestBody CreateUserRequest body,
                                                   HttpServletRequest request) {
        usersService.verifyCode(body.phone(), "login", body.code());
        UsersService.LoginResult result = usersService.loginByPhone(body.phone());
        TokenManager.TokenPair token = tokenManager.generateToken(request, result.uid(), result.role(), 1800, 3600 * 24);
        updateUserIpAsync(result.uid(), request);
        return ApiResponse.ok(
                Map.of("uid", result.uid(), "token", token),
                result.isNew() ? "成功创建用户" : "登录成功");
    }

    /** 账号密码注册 */
    @PostMapping("/register")
    public ApiResponse<Map<String, Object>> register(@Valid @RequestBody RegisterRequest body,
                                                     HttpServletRequest request) {
        UsersService.LoginResult result = usersService.registerByPassword(
                body.account(), body.password(), body.nickname(), body.phone());
        TokenManager.TokenPair token = tokenManager.generateToken(request, result.uid(), result.role(), 1800, 3600 * 24);
        updateUserIpAsync(result.uid(), request);
        return ApiResponse.ok(Map.of("uid", result.uid(), "token", token), "注册成功");
    }

    /** 忘记密码：手机号 + 验证码重置密码 */
    @PostMapping("/password/reset")
    public ApiResponse<Void> resetPassword(@Valid @RequestBody ResetPasswordRequest body) {
        usersService.resetPasswordByPhone(body.phone(), body.code(), body.newPassword());
        return ApiResponse.ok(null, "密码重置成功，请使用新密码登录");
    }

    /** 账号密码登录 */
    @PostMapping("/login/password")
    public ApiResponse<Map<String, Object>> loginByPassword(@Valid @RequestBody PasswordLoginRequest body,
                                                            HttpServletRequest request) {
        UsersService.LoginResult result = usersService.loginByPassword(body.account(), body.password());
        TokenManager.TokenPair token = tokenManager.generateToken(request, result.uid(), result.role(), 1800, 3600 * 24);
        updateUserIpAsync(result.uid(), request);
        return ApiResponse.ok(Map.of("uid", result.uid(), "token", token), "登录成功");
    }

    /** 刷新 token */
    @PostMapping("/refresh")
    public ResponseEntity<Map<String, Object>> refresh(HttpServletRequest request) {
        String refreshToken = AuthInterceptor.bearer(request);
        if (refreshToken == null) {
            return ResponseEntity.status(401).body(errorBody("refreshToken 缺失"));
        }
        TokenManager.RefreshResult result = tokenManager.refresh(request, refreshToken);
        if (result == null) {
            return ResponseEntity.status(401).body(errorBody("refreshToken 无效或已过期"));
        }
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "续签成功",
                "data", Map.of("token", result.tokens(),
                        "user", Map.of("id", result.userId(), "role", result.role()))));
    }

    private java.util.Map<String, Object> errorBody(String message) {
        return Map.of("success", false, "message", message, "code", 401);
    }

    @GetMapping("/me")
    @AuthRequired
    public ApiResponse<Map<String, Object>> me(HttpServletRequest request) {
        return ApiResponse.ok(usersService.getUser(uid(request)), "获取用户信息成功");
    }

    @PatchMapping("/me")
    @AuthRequired
    public ApiResponse<Map<String, Object>> updateMe(@Valid @RequestBody UpdateUserRequest patch,
                                                     HttpServletRequest request) {
        return ApiResponse.ok(usersService.updateUser(uid(request), patch), "更新成功");
    }

    @PostMapping("/me/logout")
    @AuthRequired
    public ApiResponse<Void> logout(HttpServletRequest request) {
        String token = AuthInterceptor.bearer(request);
        tokenManager.invalidateUser(token, uid(request));
        return ApiResponse.ok(null, "退出成功");
    }

    /** 修改密码（需登录）；旧 refresh token 会立即失效，其他设备需重新登录 */
    @PostMapping("/me/password")
    @AuthRequired
    public ApiResponse<Void> changePassword(@Valid @RequestBody ChangePasswordRequest body,
                                            HttpServletRequest request) {
        usersService.changePassword(uid(request), body.oldPassword(), body.newPassword());
        return ApiResponse.ok(null, "密码已更新");
    }

    /* ── 社交（对齐 Node user.controller.ts 后半段） ── */

    @GetMapping("/me/stats")
    @AuthRequired
    public ApiResponse<Map<String, Object>> myStats(HttpServletRequest request) {
        return ApiResponse.ok(usersService.getMyStats(UUID.fromString(uid(request))), "获取统计成功");
    }

    @GetMapping("/me/following")
    @AuthRequired
    public ApiResponse<List<Map<String, Object>>> following(HttpServletRequest request) {
        return ApiResponse.ok(usersService.getFollowingList(UUID.fromString(uid(request))), "获取关注列表成功");
    }

    @GetMapping("/me/followers")
    @AuthRequired
    public ApiResponse<List<Map<String, Object>>> followers(HttpServletRequest request) {
        return ApiResponse.ok(usersService.getFollowerList(UUID.fromString(uid(request))), "获取粉丝列表成功");
    }

    @GetMapping("/{id}/profile")
    @OptionalAuth
    public ApiResponse<Map<String, Object>> profile(HttpServletRequest request, @PathVariable String id) {
        UUID current = uid(request) != null ? UUID.fromString(uid(request)) : null;
        return ApiResponse.ok(usersService.getUserProfile(UUID.fromString(id), current), "获取用户主页成功");
    }

    @PostMapping("/{id}/follow")
    @AuthRequired
    public ApiResponse<Map<String, Object>> toggleFollow(HttpServletRequest request, @PathVariable String id) {
        Map<String, Object> data = usersService.toggleFollow(
                UUID.fromString(uid(request)), UUID.fromString(id));
        return ApiResponse.ok(data, Boolean.TRUE.equals(data.get("followed")) ? "关注成功" : "取消关注");
    }

    /* ── 管理员邀请码兑换 ───────────────────────── */

    /** 凭邀请码成为管理员（须已登录） */
    @PostMapping("/me/redeem-admin-invite")
    @AuthRequired
    public ApiResponse<Map<String, Object>> redeemAdminInvite(
            HttpServletRequest request,
            @Valid @RequestBody com.yijianqinxin.dto.AdminDtos.RedeemInviteRequest body) {
        Map<String, Object> data = inviteService.redeem(uid(request), body.code(), request);
        return ApiResponse.ok(data, "已升级为管理员");
    }

    /* ── 举报 ───────────────────────────────────── */

    /** 举报帖子 / 评论 / 用户，写入 reports 表供后台处理 */
    @PostMapping("/{id}/report")
    @AuthRequired
    public ApiResponse<Map<String, Object>> submitReport(
            HttpServletRequest request,
            @PathVariable String id,
            @Valid @RequestBody com.yijianqinxin.dto.AdminDtos.ReportRequest body) {
        // `id` 与请求体里的 targetId 需一致，避免前端传错对象
        com.yijianqinxin.dto.AdminDtos.ReportRequest merged =
                new com.yijianqinxin.dto.AdminDtos.ReportRequest(
                        body.targetType(), id, body.reason(), body.description());
        Map<String, Object> data = reportService.submit(UUID.fromString(uid(request)), merged);
        return ApiResponse.ok(data, "举报已提交");
    }

    private void updateUserIpAsync(String uid, HttpServletRequest request) {
        String ip = request.getHeader("x-forwarded-for");
        if (ip != null && ip.contains(",")) ip = ip.split(",")[0].trim();
        if (ip == null || ip.isEmpty()) ip = request.getHeader("x-real-ip");
        if (ip == null || ip.isEmpty()) ip = request.getRemoteAddr();
        final String finalIp = ip;
        final String finalUid = uid;
        new Thread(() -> usersService.updateIp(finalUid, finalIp)).start();
    }
}

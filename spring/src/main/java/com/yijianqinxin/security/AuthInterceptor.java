package com.yijianqinxin.security;

import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.entity.User;
import com.yijianqinxin.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.util.UUID;

/**
 * 认证拦截器 —— 对应 Node 版 tokenManager.authenticate() 中间件。
 *
 * 拦截标注了 @AuthRequired / @RequireRole 的 handler（见 AuthConfig 注册逻辑）。
 *
 * 除校验 token 外，还会回查数据库确认账号未被冻结（users.is_active）。
 * JWT 只在签发时写入 role，且 users.role 是只读映射，所以
 * 「角色变更」和「封禁」都必须以库为准才能立即生效。
 */
@Component
public class AuthInterceptor implements HandlerInterceptor {

    /** 管理员不受封禁限制（避免误封导致无人能进后台） */
    private static final String ADMIN_ROLE = "admin";

    /** 认证结果：uid / 以数据库为准的角色 / 是否超级管理员 / 用户实体（可能为 null） */
    public record AuthContext(String uid, String role, boolean superAdmin, User user) {}

    private final TokenManager tokenManager;
    private final UserRepository userRepository;

    public AuthInterceptor(TokenManager tokenManager, UserRepository userRepository) {
        this.tokenManager = tokenManager;
        this.userRepository = userRepository;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        AuthContext ctx = require(request);
        request.setAttribute("uid", ctx.uid());
        request.setAttribute("role", ctx.role());
        request.setAttribute("user", ctx.user());
        return true;
    }

    /** 必须登录：token 无效/过期 → 401；用户不存在 → 401；账号冻结 → 403 */
    public AuthContext require(HttpServletRequest request) {
        String token = bearer(request);
        if (token == null) {
            throw new BusinessException("未授权", 401);
        }
        TokenManager.JwtPayload payload = tokenManager.authenticate(token);
        User user = loadUser(payload.uid());
        if (user == null) {
            throw new BusinessException("用户不存在或已失效", 401);
        }
        String role = user.getRole() != null ? user.getRole() : "user";
        if (!ADMIN_ROLE.equals(role) && Boolean.FALSE.equals(user.getIsActive())) {
            throw new BusinessException("账号已被冻结，请联系管理员", 403);
        }
        return new AuthContext(payload.uid(), role, Boolean.TRUE.equals(user.getIsSuperAdmin()), user);
    }

    /**
     * 可选登录：无 token / token 无效 / 账号冻结一律按匿名处理，返回 null，不抛异常。
     * 对齐 Node 版 optionalAuth() 的行为。
     */
    public AuthContext resolveOptional(HttpServletRequest request) {
        String token = bearer(request);
        if (token == null) {
            return null;
        }
        try {
            TokenManager.JwtPayload payload = tokenManager.authenticate(token);
            User user = loadUser(payload.uid());
            if (user == null) {
                return null;
            }
            String role = user.getRole() != null ? user.getRole() : "user";
            if (!ADMIN_ROLE.equals(role) && Boolean.FALSE.equals(user.getIsActive())) {
                return null;
            }
            return new AuthContext(payload.uid(), role, Boolean.TRUE.equals(user.getIsSuperAdmin()), user);
        } catch (BusinessException ignored) {
            return null;
        }
    }

    /** 按 uid 查用户；数据层异常不让所有已登录用户掉线，返回 null 由调用方处理 */
    private User loadUser(String uid) {
        try {
            return userRepository.findById(UUID.fromString(uid)).orElse(null);
        } catch (Exception e) {
            return null;
        }
    }

    public static String bearer(HttpServletRequest request) {
        String header = request.getHeader("authorization");
        return header != null && header.startsWith("Bearer ")
                ? header.substring(7) : null;
    }
}

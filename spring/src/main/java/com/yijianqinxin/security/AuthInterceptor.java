package com.yijianqinxin.security;

import com.yijianqinxin.common.BusinessException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * 认证拦截器 —— 对应 Node 版 tokenManager.authenticate() 中间件。
 * 拦截标注了 @AuthRequired 的 handler（见 AuthConfig 注册时的路径判断）。
 */
@Component
public class AuthInterceptor implements HandlerInterceptor {

    private final TokenManager tokenManager;

    public AuthInterceptor(TokenManager tokenManager) {
        this.tokenManager = tokenManager;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        String token = bearer(request);
        if (token == null) {
            throw new BusinessException("未授权", 401);
        }
        TokenManager.JwtPayload payload = tokenManager.authenticate(token);
        request.setAttribute("uid", payload.uid());
        request.setAttribute("role", payload.role());
        return true;
    }

    public static String bearer(HttpServletRequest request) {
        String header = request.getHeader("authorization");
        return header != null && header.startsWith("Bearer ")
                ? header.substring(7) : null;
    }
}

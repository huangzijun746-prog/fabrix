package com.yijianqinxin.config;

import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.security.AuthInterceptor;
import com.yijianqinxin.security.AuthRequired;
import com.yijianqinxin.security.OptionalAuth;
import com.yijianqinxin.security.TokenManager;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * 按注解挂认证拦截器：
 * - @AuthRequired：必须带有效 token（对应 Node authenticate()）
 * - @OptionalAuth：有 token 就解析出 uid，没有也放行（对应 Node optionalAuth()）
 */
@Configuration
public class AuthConfig implements WebMvcConfigurer {

    private final AuthInterceptor authInterceptor;
    private final TokenManager tokenManager;

    public AuthConfig(AuthInterceptor authInterceptor, TokenManager tokenManager) {
        this.authInterceptor = authInterceptor;
        this.tokenManager = tokenManager;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new org.springframework.web.servlet.HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
                if (!(handler instanceof HandlerMethod method)) {
                    return true;
                }
                boolean required = AnnotatedElementUtils.hasAnnotation(method.getMethod(), AuthRequired.class)
                        || AnnotatedElementUtils.hasAnnotation(method.getBeanType(), AuthRequired.class);
                boolean optional = AnnotatedElementUtils.hasAnnotation(method.getMethod(), OptionalAuth.class)
                        || AnnotatedElementUtils.hasAnnotation(method.getBeanType(), OptionalAuth.class);
                if (required) {
                    return authInterceptor.preHandle(request, response, handler);
                }
                if (optional) {
                    String token = AuthInterceptor.bearer(request);
                    if (token != null) {
                        try {
                            TokenManager.JwtPayload payload = tokenManager.authenticate(token);
                            request.setAttribute("uid", payload.uid());
                            request.setAttribute("role", payload.role());
                        } catch (BusinessException ignored) {
                            // 无效 token 不阻断 optional 接口（对齐 Node optionalAuth 行为）
                        }
                    }
                }
                return true;
            }
        });
    }
}

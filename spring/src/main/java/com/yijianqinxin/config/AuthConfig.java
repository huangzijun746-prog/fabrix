package com.yijianqinxin.config;

import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.security.AuthInterceptor;
import com.yijianqinxin.security.AuthRequired;
import com.yijianqinxin.security.OptionalAuth;
import com.yijianqinxin.security.RequireRole;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.Arrays;

/**
 * 按注解挂认证拦截器：
 * - @AuthRequired：必须带有效 token（对应 Node authenticate()）
 * - @OptionalAuth：有 token 就解析出 uid，没有也放行（对应 Node optionalAuth()）
 * - @RequireRole：必须登录且数据库角色在允许列表内（后台接口专用，隐含登录要求）
 *
 * 令牌校验与数据库状态回查统一在 AuthInterceptor 完成，这里只负责注解分发。
 */
@Configuration
public class AuthConfig implements WebMvcConfigurer {

    private final AuthInterceptor authInterceptor;

    public AuthConfig(AuthInterceptor authInterceptor) {
        this.authInterceptor = authInterceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new org.springframework.web.servlet.HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
                if (!(handler instanceof HandlerMethod method)) {
                    return true;
                }
                RequireRole roleRule = resolveAnnotation(method, RequireRole.class);
                boolean required = roleRule != null || resolveAnnotation(method, AuthRequired.class) != null;
                boolean optional = resolveAnnotation(method, OptionalAuth.class) != null;

                if (required) {
                    AuthInterceptor.AuthContext ctx = authInterceptor.require(request);
                    if (roleRule != null) {
                        checkRole(ctx.role(), ctx.superAdmin(), roleRule);
                    }
                    request.setAttribute("uid", ctx.uid());
                    request.setAttribute("role", ctx.role());
                    request.setAttribute("superAdmin", ctx.superAdmin());
                    request.setAttribute("user", ctx.user());
                    return true;
                }
                if (optional) {
                    AuthInterceptor.AuthContext ctx = authInterceptor.resolveOptional(request);
                    if (ctx != null) {
                        request.setAttribute("uid", ctx.uid());
                        request.setAttribute("role", ctx.role());
                        request.setAttribute("superAdmin", ctx.superAdmin());
                        request.setAttribute("user", ctx.user());
                    }
                }
                return true;
            }
        });
    }

    private void checkRole(String role, boolean superAdmin, RequireRole rule) {
        if (role == null || !Arrays.asList(rule.value()).contains(role)) {
            throw new BusinessException("无权访问", 403);
        }
        if (rule.superAdmin() && !superAdmin) {
            throw new BusinessException("仅超级管理员可操作", 403);
        }
    }

    /** 方法级的注解优先，其次类级（方法级无法覆盖类级，这里仅作优先级说明） */
    private <A extends java.lang.annotation.Annotation> A resolveAnnotation(HandlerMethod method, Class<A> type) {
        A onMethod = AnnotatedElementUtils.findMergedAnnotation(method.getMethod(), type);
        if (onMethod != null) return onMethod;
        return AnnotatedElementUtils.findMergedAnnotation(method.getBeanType(), type);
    }
}

package com.yijianqinxin.security;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * 标注接口需要的角色（隐含必须登录）。
 * 可加在方法或类上；类上的注解对类内所有方法生效。
 * 校验在 AuthConfig 的拦截器中完成 —— token 里的 role 仅代表签发时刻，
 * 实际鉴权时以数据库 users.role 为准（角色变更 / 封禁立即生效）。
 */
@Target({ElementType.METHOD, ElementType.TYPE})
@Retention(RetentionPolicy.RUNTIME)
public @interface RequireRole {

    /** 允许访问的角色，满足其一即可 */
    String[] value() default {"admin"};

    /** 要求超级管理员（users.is_super_admin = true），默认 false */
    boolean superAdmin() default false;
}

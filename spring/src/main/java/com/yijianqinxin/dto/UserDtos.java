package com.yijianqinxin.dto;

import jakarta.validation.constraints.*;

/**
 * 请求体 DTO —— 对齐 Node 版 schemas/user.schema.ts 的 Zod 校验。
 */
public class UserDtos {    public record VirtualCodeRequest(
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = "^1[3-9]\\d{9}$", message = "手机号格式不正确")
            String phone,
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = "^\\d{6}$", message = "验证码格式不正确")
            String code,
            @jakarta.validation.constraints.Pattern(regexp = "^(login|reset)$", message = "验证码用途不正确")
            String type) {}

    public record OtpRequest(
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = "^1[3-9]\\d{9}$", message = "手机号格式不正确")
            String phone,
            @NotNull Long timestamp) {}

    public record CreateUserRequest(
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = "^1[3-9]\\d{9}$", message = "手机号格式不正确")
            String phone,
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = "^\\d{6}$", message = "验证码格式不正确")
            String code) {}

    public record RegisterRequest(
            @NotBlank @Size(min = 3, max = 50, message = "账号长度须为 3-50")
            @jakarta.validation.constraints.Pattern(regexp = "^[a-zA-Z0-9_]+$", message = "账号只能包含字母、数字和下划线")
            String account,
            @NotBlank @Size(min = 6, max = 64, message = "密码长度须为 6-64")
            String password,
            @Size(min = 1, max = 50) String nickname,
            @jakarta.validation.constraints.Pattern(regexp = "^$|^1[3-9]\\d{9}$", message = "手机号格式不正确")
            String phone) {}

    /** 忘记密码：通过已绑定手机号 + 验证码重置密码 */
    public record ResetPasswordRequest(
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = "^1[3-9]\\d{9}$", message = "手机号格式不正确")
            String phone,
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = "^\\d{6}$", message = "验证码格式不正确")
            String code,
            @NotBlank @Size(min = 6, max = 64, message = "新密码长度须为 6-64")
            String newPassword) {}

    public record PasswordLoginRequest(
            @NotBlank @Size(max = 50) String account,
            @NotBlank @Size(max = 64) String password) {}

    /** 修改密码：仅支持已设置过密码的账号 */
    public record ChangePasswordRequest(
            @NotBlank @Size(max = 64, message = "原密码过长") String oldPassword,
            @NotBlank @Size(min = 6, max = 64, message = "新密码长度须为 6-64") String newPassword) {}

    public record UpdateUserRequest(
            @Size(min = 1, max = 50) String nickname,
            @org.hibernate.validator.constraints.URL String avatar,
            @Size(max = 200) String bio,
            @DecimalMin("50") @DecimalMax("250") Double height,
            @DecimalMin("20") @DecimalMax("300") Double weight,
            @DecimalMin("50") @DecimalMax("200") Double bust,
            @DecimalMin("40") @DecimalMax("200") Double waist,
            @DecimalMin("50") @DecimalMax("200") Double hip) {}
}

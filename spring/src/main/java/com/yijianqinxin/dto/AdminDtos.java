package com.yijianqinxin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * 后台管理相关请求体。
 * 服务端仍会二次校验枚举值（Bean Validation 只能保证非空）。
 */
public class AdminDtos {

    /** 冻结 / 解冻用户 */
    public record UpdateUserStatusRequest(@NotNull(message = "isActive 不能为空") Boolean isActive) {}

    /** 修改角色：目前只开放 user / admin，studio 账号走工作室入驻流程 */
    public record UpdateUserRoleRequest(
            @NotBlank(message = "role 不能为空") String role) {}

    /** 授予 / 撤销超级管理员标记（仅超级管理员可调用） */
    public record UpdateSuperAdminRequest(
            @NotNull(message = "enabled 不能为空") Boolean enabled) {}

    /** 强制设置帖子状态（hidden / isDeleted），null 表示该项不变 */
    public record UpdateFeedItemRequest(Boolean hidden, Boolean deleted) {}

    /**
     * 用户端举报。
     *
     * targetId 由路径参数 `POST /v1/users/{id}/report` 决定，请求体里不需要再传；
     * 但 @RequestBody + @Valid 会在控制器覆盖前先校验，若要求 targetId 非空，
     * 前端（体里本来就没有 targetId）会直接 422。因此这里 targetId 允许为空，
     * 仅作为兼容字段保留，服务端始终以路径参数为准。
     */
    public record ReportRequest(
            @NotBlank(message = "targetType 不能为空") String targetType,
            String targetId,
            @NotBlank(message = "reason 不能为空") @Size(max = 100, message = "举报原因最多 100 字") String reason,
            @Size(max = 1000, message = "补充说明最多 1000 字") String description) {}

    /** 后台处理举报：status=approved/rejected；action=none/hide/delete（仅对 feed/comment 生效） */
    public record HandleReportRequest(
            @NotBlank(message = "status 不能为空") String status,
            String action) {}

    /** 超级管理员生成邀请码：有效期天数不填默认 7 天，最多 30 天 */
    public record CreateInviteRequest(Integer expiresInDays) {}

    /** 用户凭邀请码申请成为管理员 */
    public record RedeemInviteRequest(
            @NotBlank(message = "邀请码不能为空") String code) {}

    /** 后台系统设置：value 可以是布尔或文本，服务端按 key 做类型校验 */
    public record UpdateSettingRequest(
            @NotNull(message = "value 不能为空") Object value) {}
}

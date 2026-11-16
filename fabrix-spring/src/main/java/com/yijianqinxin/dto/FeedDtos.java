package com.yijianqinxin.dto;

import jakarta.validation.constraints.*;

import java.util.List;

/**
 * Feed 模块请求 DTO —— 校验规则对齐 Node 版 feed.controller.ts 的 Zod schema。
 */
public final class FeedDtos {

    private FeedDtos() {}

    /** 发布帖子（对齐 CreateFeedItemSchema） */
    public record CreateFeedItemRequest(
            @NotEmpty @Size(min = 1, max = 9) List<@org.hibernate.validator.constraints.URL String> images,
            @NotBlank @Size(min = 1, max = 200) String title,
            @Size(max = 1000) String desc,
            @Size(max = 10) List<String> topics,
            @Pattern(regexp = "AI 生成|AI 风格迁移|社区穿搭",
                    message = "tag 必须是 AI 生成 / AI 风格迁移 / 社区穿搭") String tag) {}

    /** 评论（对齐 CommentSchema） */
    public record CommentRequest(
            @NotBlank @Size(min = 1, max = 500) String content,
            String parentId,
            String replyToId) {}

    /** 日程（对齐 ScheduleSchema，更新时全字段可选） */
    public record ScheduleRequest(
            @Size(min = 1, max = 200) String title,
            @Pattern(regexp = "\\d{4}-\\d{2}-\\d{2}", message = "日期格式应为 YYYY-MM-DD") String date,
            @Pattern(regexp = "\\d{2}:\\d{2}", message = "时间格式应为 HH:mm") String startTime,
            @Pattern(regexp = "\\d{2}:\\d{2}", message = "时间格式应为 HH:mm") String endTime,
            @Pattern(regexp = "work|social|personal", message = "type 必须是 work/social/personal") String type,
            @Size(max = 500) String note) {}
}

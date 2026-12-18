package com.yijianqinxin.controller;

import com.yijianqinxin.common.ApiResponse;
import com.yijianqinxin.dto.FeedDtos.CommentRequest;
import com.yijianqinxin.dto.FeedDtos.CreateFeedItemRequest;
import com.yijianqinxin.dto.FeedDtos.ScheduleRequest;
import com.yijianqinxin.security.AuthRequired;
import com.yijianqinxin.security.OptionalAuth;
import com.yijianqinxin.service.FeedCommentService;
import com.yijianqinxin.service.FeedService;
import com.yijianqinxin.service.ScheduleService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * 风格流控制器 —— 对齐 Node 版 feed.controller.ts 的全部 24 条路由
 * （feed 18 条 + schedule 5 条 + weather 1 条）。
 * @OptionalAuth：有 token 解析 uid、没 token 也放行；@AuthRequired：必须登录。
 */
@RestController
@RequestMapping("/api/v1/feed")
public class FeedController {

    private final FeedService feedService;
    private final FeedCommentService commentService;
    private final ScheduleService scheduleService;

    public FeedController(FeedService feedService, FeedCommentService commentService,
                          ScheduleService scheduleService) {
        this.feedService = feedService;
        this.commentService = commentService;
        this.scheduleService = scheduleService;
    }

    private static UUID uid(HttpServletRequest request) {
        Object v = request.getAttribute("uid");
        return v != null ? UUID.fromString((String) v) : null;
    }

    private static String clientIp(HttpServletRequest request) {
        String fwd = request.getHeader("x-forwarded-for");
        if (fwd != null) {
            String first = fwd.split(",")[0].trim();
            if (!first.isEmpty()) return first;
        }
        return request.getHeader("x-real-ip");
    }

    /* ── 帖子 ───────────────────────────────────── */

    @GetMapping("/items")
    @OptionalAuth
    public ApiResponse<Map<String, Object>> getItems(
            HttpServletRequest request,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "pageSize", defaultValue = "20") int pageSize,
            @RequestParam(value = "tab", required = false) String tab,
            @RequestParam(value = "keyword", required = false) String keyword) {
        Map<String, Object> data = feedService.getFeedItems(page, pageSize, uid(request), tab, keyword);
        return ApiResponse.ok(data, "获取风格流成功");
    }

    @GetMapping("/items/{id}")
    @OptionalAuth
    public ApiResponse<Map<String, Object>> getDetail(HttpServletRequest request, @PathVariable String id) {
        Map<String, Object> data = feedService.getFeedDetail(id, uid(request));
        return ApiResponse.ok(data, "获取详情成功");
    }

    @PostMapping("/items/{id}/view")
    @OptionalAuth
    public ApiResponse<Void> recordView(HttpServletRequest request, @PathVariable String id) {
        feedService.incrementViews(id, uid(request), clientIp(request));
        return ApiResponse.ok(null, "浏览量已记录");
    }

    @PostMapping("/items/{id}/like")
    @AuthRequired
    public ApiResponse<Map<String, Object>> toggleLike(HttpServletRequest request, @PathVariable String id) {
        Map<String, Object> data = feedService.toggleLikeFeedItem(uid(request), id);
        return ApiResponse.ok(data, Boolean.TRUE.equals(data.get("liked")) ? "点赞成功" : "取消点赞");
    }

    @PostMapping("/items/{id}/collect")
    @AuthRequired
    public ApiResponse<Map<String, Object>> toggleCollect(HttpServletRequest request, @PathVariable String id) {
        Map<String, Object> data = feedService.toggleCollectFeedItem(uid(request), id);
        return ApiResponse.ok(data, Boolean.TRUE.equals(data.get("collected")) ? "收藏成功" : "取消收藏");
    }

    @GetMapping("/collections")
    @AuthRequired
    public ApiResponse<List<Map<String, Object>>> getCollections(HttpServletRequest request) {
        return ApiResponse.ok(feedService.getCollectedPosts(uid(request)), "获取收藏列表成功");
    }

    @PostMapping("/items")
    @AuthRequired
    public ApiResponse<Map<String, Object>> createItem(
            HttpServletRequest request,
            @Valid @RequestBody CreateFeedItemRequest body) {
        Map<String, Object> data = feedService.createFeedItem(uid(request), body);
        return ApiResponse.ok(data, "发布成功");
    }

    @GetMapping("/my-posts")
    @AuthRequired
    public ApiResponse<Map<String, Object>> getMyPosts(HttpServletRequest request) {
        return ApiResponse.ok(feedService.getMyFeedItems(uid(request)), "获取成功");
    }

    @DeleteMapping("/items/{id}")
    @AuthRequired
    public ApiResponse<Void> deleteItem(HttpServletRequest request, @PathVariable String id) {
        feedService.deleteFeedItem(id, uid(request));
        return ApiResponse.ok(null, "删除成功");
    }

    @PatchMapping("/items/{id}/hide")
    @AuthRequired
    public ApiResponse<Map<String, Object>> toggleHide(HttpServletRequest request, @PathVariable String id) {
        Map<String, Object> data = feedService.toggleHideFeedItem(id, uid(request));
        return ApiResponse.ok(data, Boolean.TRUE.equals(data.get("hidden")) ? "已隐藏" : "已取消隐藏");
    }

    /* ── 评论 ───────────────────────────────────── */

    @GetMapping("/items/{id}/comments")
    @OptionalAuth
    public ApiResponse<Map<String, Object>> getComments(
            HttpServletRequest request,
            @PathVariable String id,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "pageSize", defaultValue = "20") int pageSize) {
        Map<String, Object> data = commentService.getComments(id, uid(request), page, pageSize);
        return ApiResponse.ok(data, "获取评论成功");
    }

    @PostMapping("/items/{id}/comments")
    @AuthRequired
    public ApiResponse<Map<String, Object>> postComment(
            HttpServletRequest request,
            @PathVariable String id,
            @Valid @RequestBody CommentRequest body) {
        Map<String, Object> data = commentService.postComment(
                uid(request), id, body.content(), body.parentId(), body.replyToId());
        return ApiResponse.ok(data, "评论成功");
    }

    @GetMapping("/comments/{commentId}/replies")
    @OptionalAuth
    public ApiResponse<List<Map<String, Object>>> getReplies(
            HttpServletRequest request, @PathVariable String commentId) {
        return ApiResponse.ok(commentService.getReplies(commentId, uid(request)), "获取回复成功");
    }

    @PostMapping("/comments/{commentId}/like")
    @AuthRequired
    public ApiResponse<Map<String, Object>> toggleCommentLike(
            HttpServletRequest request, @PathVariable String commentId) {
        Map<String, Object> data = commentService.toggleLike(uid(request), commentId);
        return ApiResponse.ok(data, Boolean.TRUE.equals(data.get("liked")) ? "点赞成功" : "取消点赞");
    }

    /* ── 天气 ───────────────────────────────────── */

    @GetMapping("/weather")
    @OptionalAuth
    public ApiResponse<Map<String, Object>> getWeather(
            HttpServletRequest request,
            @RequestParam(value = "lat", required = false) Double lat,
            @RequestParam(value = "lng", required = false) Double lng) {
        Map<String, Object> data = feedService.getWeather(clientIp(request), uid(request), lat, lng);
        return ApiResponse.ok(data, "获取天气成功");
    }

    /* ── 日程 ───────────────────────────────────── */

    @GetMapping("/schedule")
    @AuthRequired
    public ApiResponse<List<Map<String, Object>>> getUpcomingSchedule(HttpServletRequest request) {
        return ApiResponse.ok(scheduleService.getUpcomingSchedule(uid(request)), "获取日程成功");
    }

    @GetMapping("/schedules")
    @AuthRequired
    public ApiResponse<List<Map<String, Object>>> getSchedules(
            HttpServletRequest request,
            @RequestParam(value = "date", required = false) String date) {
        return ApiResponse.ok(scheduleService.getSchedules(uid(request), date), "获取日程成功");
    }

    @PostMapping("/schedule")
    @AuthRequired
    public ApiResponse<Map<String, Object>> createSchedule(
            HttpServletRequest request,
            @Valid @RequestBody ScheduleRequest body) {
        return ApiResponse.ok(scheduleService.createSchedule(uid(request), body), "创建日程成功");
    }

    @PutMapping("/schedule/{id}")
    @AuthRequired
    public ApiResponse<Map<String, Object>> updateSchedule(
            HttpServletRequest request,
            @PathVariable String id,
            @Valid @RequestBody ScheduleRequest body) {
        return ApiResponse.ok(scheduleService.updateSchedule(uid(request), id, body), "更新日程成功");
    }

    @DeleteMapping("/schedule/{id}")
    @AuthRequired
    public ApiResponse<Void> deleteSchedule(HttpServletRequest request, @PathVariable String id) {
        scheduleService.deleteSchedule(uid(request), id);
        return ApiResponse.ok(null, "删除日程成功");
    }
}

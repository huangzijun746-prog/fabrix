package com.yijianqinxin.service;

import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.dto.FeedDtos.ScheduleRequest;
import com.yijianqinxin.entity.Schedule;
import com.yijianqinxin.repository.ScheduleRepository;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * 用户日程服务 —— 对齐 Node 版 src/services/schedule.service.ts。
 * toEvent 输出 {id, date, time, label, type}；getSchedules 输出裸行。
 */
@Service
public class ScheduleService {

    private final ScheduleRepository scheduleRepo;
    private final StringRedisTemplate redis;

    public ScheduleService(ScheduleRepository scheduleRepo, StringRedisTemplate redis) {
        this.scheduleRepo = scheduleRepo;
        this.redis = redis;
    }

    private void invalidateTodayOutfitCache(UUID userId) {
        try {
            redis.delete(WardrobeService.dailyOutfitCacheKey(userId));
        } catch (Exception ignored) {
        }
    }

    /** 获取用户今日及未来日程（近期） */
    public List<Map<String, Object>> getUpcomingSchedule(UUID userId) {
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Shanghai"));
        List<Schedule> rows = scheduleRepo
                .findTop20ByUserIdAndDateGreaterThanEqualOrderByDateAscStartTimeAsc(userId, today);
        List<Map<String, Object>> result = new ArrayList<>(rows.size());
        for (Schedule r : rows) result.add(toEvent(r));
        return result;
    }

    /** 获取用户指定日期日程（裸行结构，对齐 Node 版返回值） */
    public List<Map<String, Object>> getSchedules(UUID userId, String date) {
        LocalDate d = date != null && !date.isBlank() ? LocalDate.parse(date)
                : LocalDate.now(java.time.ZoneId.of("Asia/Shanghai"));
        List<Schedule> rows = scheduleRepo.findByUserIdAndDateOrderByStartTimeAsc(userId, d);
        List<Map<String, Object>> result = new ArrayList<>(rows.size());
        for (Schedule r : rows) result.add(rowDto(r));
        return result;
    }

    /** 创建日程 */
    @Transactional
    public Map<String, Object> createSchedule(UUID userId, ScheduleRequest body) {
        if (body.title() == null || body.title().isBlank()) {
            throw new BusinessException("日程标题不能为空", 400);
        }
        if (body.date() == null) {
            throw new BusinessException("日期不能为空", 400);
        }

        Schedule s = new Schedule();
        s.setUserId(userId);
        s.setTitle(body.title().trim());
        s.setDate(LocalDate.parse(body.date()));
        s.setStartTime(body.startTime());
        s.setEndTime(body.endTime());
        s.setType(body.type() != null ? body.type() : "personal");
        s.setNote(body.note());
        Map<String, Object> dto = rowDto(scheduleRepo.saveAndFlush(s));
        invalidateTodayOutfitCache(userId);
        return dto;
    }

    /** 更新日程 */
    @Transactional
    public Map<String, Object> updateSchedule(UUID userId, String id, ScheduleRequest patch) {
        UUID sid = parseId(id);
        Schedule existing = scheduleRepo.findByIdAndUserId(sid, userId)
                .orElseThrow(() -> new BusinessException("日程不存在", 404));

        if (patch.title() != null) existing.setTitle(patch.title().trim());
        if (patch.date() != null) existing.setDate(LocalDate.parse(patch.date()));
        if (patch.startTime() != null) existing.setStartTime(patch.startTime());
        if (patch.endTime() != null) existing.setEndTime(patch.endTime());
        if (patch.type() != null) existing.setType(patch.type());
        if (patch.note() != null) existing.setNote(patch.note());
        existing.setUpdatedAt(java.time.OffsetDateTime.now());

        Map<String, Object> dto = rowDto(scheduleRepo.saveAndFlush(existing));
        invalidateTodayOutfitCache(userId);
        return dto;
    }

    /** 删除日程 */
    @Transactional
    public void deleteSchedule(UUID userId, String id) {
        UUID sid = parseId(id);
        Schedule s = scheduleRepo.findByIdAndUserId(sid, userId)
                .orElseThrow(() -> new BusinessException("日程不存在", 404));
        scheduleRepo.delete(s);
        invalidateTodayOutfitCache(userId);
    }

    /* ── DTO ───────────────────────────────────── */

    /** 日历事件结构（前端 ScheduleEvent） */
    private Map<String, Object> toEvent(Schedule r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId().toString());
        m.put("date", r.getDate() != null ? r.getDate().toString() : null);
        String time = "全天";
        if (r.getStartTime() != null) {
            time = r.getEndTime() != null ? r.getStartTime() + " - " + r.getEndTime() : r.getStartTime();
        }
        m.put("time", time);
        m.put("label", r.getTitle());
        m.put("type", r.getType() != null ? r.getType() : "personal");
        return m;
    }

    /** 裸行结构（对齐 Node 版 returning() 的字段） */
    private Map<String, Object> rowDto(Schedule r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId().toString());
        m.put("userId", r.getUserId().toString());
        m.put("title", r.getTitle());
        m.put("date", r.getDate() != null ? r.getDate().toString() : null);
        m.put("startTime", r.getStartTime());
        m.put("endTime", r.getEndTime());
        m.put("type", r.getType());
        m.put("note", r.getNote());
        m.put("createdAt", r.getCreatedAt() != null ? r.getCreatedAt().toString() : null);
        m.put("updatedAt", r.getUpdatedAt() != null ? r.getUpdatedAt().toString() : null);
        return m;
    }

    private static UUID parseId(String id) {
        try {
            return UUID.fromString(id);
        } catch (IllegalArgumentException e) {
            throw new BusinessException("日程不存在", 404);
        }
    }
}

package com.yijianqinxin.repository;

import com.yijianqinxin.entity.Schedule;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ScheduleRepository extends JpaRepository<Schedule, UUID> {

    /** 今日及未来日程（对齐 getUpcomingSchedule） */
    List<Schedule> findTop20ByUserIdAndDateGreaterThanEqualOrderByDateAscStartTimeAsc(UUID userId, LocalDate date);

    /** 指定日期日程（对齐 getSchedules） */
    List<Schedule> findByUserIdAndDateOrderByStartTimeAsc(UUID userId, LocalDate date);

    Optional<Schedule> findByIdAndUserId(UUID id, UUID userId);
}

package com.yijianqinxin.repository;

import com.yijianqinxin.entity.AdminLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface AdminLogRepository extends JpaRepository<AdminLog, UUID> {
}

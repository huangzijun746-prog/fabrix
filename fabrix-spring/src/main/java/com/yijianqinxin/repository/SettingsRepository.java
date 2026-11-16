package com.yijianqinxin.repository;

import com.yijianqinxin.entity.SystemSetting;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SettingsRepository extends JpaRepository<SystemSetting, UUID> {

    Optional<SystemSetting> findByKey(String key);

    List<SystemSetting> findByKeyIn(List<String> keys);

    boolean existsByKey(String key);
}

package com.yijianqinxin.repository;

import com.yijianqinxin.entity.Studio;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface StudioRepository extends JpaRepository<Studio, UUID> {

    Optional<Studio> findByUserId(UUID userId);
}

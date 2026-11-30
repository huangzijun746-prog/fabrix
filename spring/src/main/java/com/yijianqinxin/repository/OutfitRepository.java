package com.yijianqinxin.repository;

import com.yijianqinxin.entity.Outfit;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** 收藏搭配仓库 */
public interface OutfitRepository extends JpaRepository<Outfit, UUID> {

    List<Outfit> findByUserIdOrderByCreatedAtDesc(UUID userId);

    Optional<Outfit> findByIdAndUserId(UUID id, UUID userId);
}

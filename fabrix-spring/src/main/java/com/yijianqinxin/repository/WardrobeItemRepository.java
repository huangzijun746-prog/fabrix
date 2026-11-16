package com.yijianqinxin.repository;

import com.yijianqinxin.entity.WardrobeItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** 衣橱单品仓库（user_id + 可选 category 过滤在 @Query 里做，'all' 传 null） */
public interface WardrobeItemRepository extends JpaRepository<WardrobeItem, UUID> {

    @Query("select w from WardrobeItem w where w.userId = :uid and (:category is null or w.category = :category) order by w.createdAt desc")
    List<WardrobeItem> findByUser(@Param("uid") UUID uid, @Param("category") String category);

    Optional<WardrobeItem> findByIdAndUserId(UUID id, UUID userId);

    List<WardrobeItem> findByIdInAndUserId(List<UUID> ids, UUID userId);

    List<WardrobeItem> findByUserIdOrderByCreatedAtDesc(UUID userId);

    long countByUserId(UUID userId);
}

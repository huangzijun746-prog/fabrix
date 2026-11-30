package com.yijianqinxin.repository;

import com.yijianqinxin.entity.UserFollow;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface UserFollowRepository extends JpaRepository<UserFollow, UUID> {

    Optional<UserFollow> findByFollowerIdAndFollowingId(UUID followerId, UUID followingId);

    long countByFollowingId(UUID followingId);

    long countByFollowerId(UUID followerId);

    /** 某人的粉丝列表（发新帖通知用） */
    java.util.List<UserFollow> findByFollowingId(UUID followingId);

    /** 关注列表（按关注时间倒序） */
    java.util.List<UserFollow> findByFollowerIdOrderByCreatedAtDesc(UUID followerId);
}

package com.yijianqinxin.repository;

import com.yijianqinxin.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByPhone(String phone);

    Optional<User> findByAccount(String account);

    /* 后台列表用原生 SQL：keyword 传空串时用 `:kw = ''` 短路，
       避免 HQL 把未指定类型的 null 参数推断成 bytea（PG 报 lower(bytea) 不存在）。
       分页参数在 SQL 里显式 offset/fetch，不依赖 Spring 改写。 */

    @Query(value = "select * from users u where (cast(:kw as text) = '' "
            + "or lower(coalesce(u.account, '')) like lower('%' || cast(:kw as text) || '%') "
            + "or lower(coalesce(u.nickname, '')) like lower('%' || cast(:kw as text) || '%') "
            + "or coalesce(u.phone, '') like '%' || cast(:kw as text) || '%') "
            + "order by u.created_at desc limit :size offset :offset", nativeQuery = true)
    List<User> adminList(@Param("kw") String keyword,
                         @Param("size") int size,
                         @Param("offset") int offset);

    @Query(value = "select count(*) from users u where (cast(:kw as text) = '' "
            + "or lower(coalesce(u.account, '')) like lower('%' || cast(:kw as text) || '%') "
            + "or lower(coalesce(u.nickname, '')) like lower('%' || cast(:kw as text) || '%') "
            + "or coalesce(u.phone, '') like '%' || cast(:kw as text) || '%')", nativeQuery = true)
    long adminCount(@Param("kw") String keyword);

    /** role 是 PG 枚举列，实体里映射为只读，改角色只能走原生 SQL 并显式 cast。
        clearAutomatically 清一级缓存，否则同一事务里重新查询会拿到旧实体。 */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = "update users set role = cast(:role as user_role), updated_at = now() where id = :id",
            nativeQuery = true)
    void updateRole(@Param("id") UUID id, @Param("role") String role);
}

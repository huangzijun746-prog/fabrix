-- 管理员初始化与权限相关数据
-- 在已有库上执行：psql -U postgres -d <库名> -f admin-init.sql
-- 注意：本脚本可重复执行，不会覆盖已有数据以外的内容。

-- 1) 注册开关（system_settings.value 是 jsonb，必须写合法 JSON）
INSERT INTO system_settings (key, value, description, updated_at)
VALUES ('registration_enabled', 'true'::jsonb, '是否开放注册', now())
ON CONFLICT (key) DO NOTHING;

-- 2) 提升管理员（把 account 换成你自己的账号）
--    首次部署：先启动应用、用 /api/v1/users/register 注册账号（密码哈希由应用生成，
--    不要手写进数据库），再执行下面的 UPDATE。
--    role 是 PG 枚举 user_role，需要显式 cast。
-- UPDATE users SET role = 'admin'::user_role, updated_at = now() WHERE account = 'admin';

-- 3) 超级管理员：可签发邀请码 / 直接授予管理员角色（一步到位）
-- UPDATE users SET role = 'admin'::user_role, is_super_admin = true, updated_at = now()
--   WHERE account = 'superadmin';
--    已有库升级请先执行 admin-invite.sql，它会补上 is_super_admin 列与 admin_invites 表。
--    初始化完成后不再需要手改数据库：新增管理员一律通过后台「邀请码管理」，
--    或在「用户管理」里由超级管理员直接授予。

-- 4) 查看现有管理员
-- SELECT id, account, phone, nickname, role, is_super_admin, is_active FROM users WHERE role = 'admin';

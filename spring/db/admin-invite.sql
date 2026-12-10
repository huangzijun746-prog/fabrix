-- 管理员体系升级：超级管理员 + 邀请码
-- 在已有库上执行：psql -U postgres -d fabrix -f db/admin-invite.sql
-- 可重复执行（IF NOT EXISTS / ON CONFLICT）。

-- 1) 超级管理员标记
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_super_admin boolean DEFAULT false NOT NULL;

-- 2) 管理员邀请码
--    code_hash 只存 SHA-256 摘要，数据库泄露也拿不到明文邀请码。
CREATE TABLE IF NOT EXISTS admin_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash character varying(64) NOT NULL UNIQUE,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamp without time zone,
  used_by uuid REFERENCES users(id) ON DELETE SET NULL,
  used_at timestamp without time zone,
  revoked_at timestamp without time zone,
  created_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_invites_created_at ON admin_invites (created_at DESC);

-- 3) 指定超级管理员（把 account 换成你自己的账号；role 需是 admin）
-- UPDATE users SET is_super_admin = true, updated_at = now() WHERE account = 'admin';

-- 4) 查看现有管理员
-- SELECT id, account, phone, nickname, role, is_super_admin, is_active FROM users WHERE role = 'admin';

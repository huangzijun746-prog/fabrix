-- 清理种子用户（ID 均为 00000000-0000-0000-0001-xxx 的样例账号）
-- 在已有库上执行：psql -U postgres -d fabrix -f db/clean-seed-users.sql
-- 只删 6 个种子用户及其工作室、通知、关联记录；真实注册用户不动。
--
-- 种子用户：
--   00000000-0000-0000-0001-000000000001  林晓薇（MUSE 缪斯工作室）
--   00000000-0000-0000-0001-000000000002  陈思远（THREAD 线程工作室）
--   00000000-0000-0000-0001-000000000003  Mia Laurent（PALETTE 调色板）
--   00000000-0000-0000-0001-000000000004  张玮琛
--   00000000-0000-0000-0001-000000000005  Kevin Wu
--   00000000-0000-0000-0001-000000000006  Admin（种子管理员，一并清掉）

BEGIN;

CREATE TEMP TABLE seed_users ON COMMIT DROP AS
  SELECT id FROM users WHERE id::text LIKE '00000000-0000-0000-0001-%';

CREATE TEMP TABLE seed_studios ON COMMIT DROP AS
  SELECT id FROM studios WHERE user_id IN (SELECT id FROM seed_users);

-- 种子工作室的帖子（当前为 0，保留语句以防后续导出库有数据）
DELETE FROM feed_collects    WHERE feed_item_id IN (SELECT f.id FROM feed_items f WHERE f.author_id IN (SELECT id FROM seed_studios));
DELETE FROM feed_likes       WHERE feed_item_id IN (SELECT f.id FROM feed_items f WHERE f.author_id IN (SELECT id FROM seed_studios));
DELETE FROM feed_comments    WHERE feed_item_id IN (SELECT f.id FROM feed_items f WHERE f.author_id IN (SELECT id FROM seed_studios));
DELETE FROM feed_items       WHERE author_id IN (SELECT id FROM seed_studios);

-- 种子用户自己的业务数据
DELETE FROM feed_collects    WHERE user_id IN (SELECT id FROM seed_users);
DELETE FROM feed_likes       WHERE user_id IN (SELECT id FROM seed_users);
DELETE FROM feed_comments    WHERE user_id IN (SELECT id FROM seed_users);
DELETE FROM feed_items       WHERE author_id IN (SELECT id FROM seed_users);
DELETE FROM wardrobe_items   WHERE user_id IN (SELECT id FROM seed_users);
DELETE FROM outfits          WHERE user_id IN (SELECT id FROM seed_users);
DELETE FROM schedules        WHERE user_id IN (SELECT id FROM seed_users);
DELETE FROM notifications    WHERE user_id IN (SELECT id FROM seed_users);
DELETE FROM user_follows     WHERE follower_id IN (SELECT id FROM seed_users) OR following_id IN (SELECT id FROM seed_users);
DELETE FROM reports          WHERE reporter_id IN (SELECT id FROM seed_users);
DELETE FROM admin_logs       WHERE admin_id IN (SELECT id FROM seed_users);
DELETE FROM style_reports    WHERE user_id IN (SELECT id FROM seed_users);
DELETE FROM orders           WHERE user_id IN (SELECT id FROM seed_users);
DELETE FROM custom_orders    WHERE user_id IN (SELECT id FROM seed_users);
DELETE FROM conversations    WHERE user_id IN (SELECT id FROM seed_users);
DELETE FROM studio_chat_settings WHERE user_id IN (SELECT id FROM seed_users) OR studio_id IN (SELECT id FROM seed_studios);
DELETE FROM admin_invites    WHERE created_by IN (SELECT id FROM seed_users) OR used_by IN (SELECT id FROM seed_users);

-- 工作室本身
-- products.studio_id 无级联：先把种子工作室的商品解绑（保留商品与历史订单），再删工作室
UPDATE products SET studio_id = NULL WHERE studio_id IN (SELECT id FROM seed_studios);
DELETE FROM studio_chat_settings WHERE studio_id IN (SELECT id FROM seed_studios);
DELETE FROM studios WHERE id IN (SELECT id FROM seed_studios);

-- 最后删用户
DELETE FROM users WHERE id IN (SELECT id FROM seed_users);

COMMIT;

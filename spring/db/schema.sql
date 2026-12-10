-- 衣见倾心智能穿搭平台 V1.0 — PostgreSQL 建表脚本
-- 由实际运行库导出（表/列/枚举/主键/约束/索引），供全新环境初始化使用
-- 用法：psql -U postgres -d <新库> -f schema.sql

CREATE TYPE conversation_target_type AS ENUM ('user', 'studio');
CREATE TYPE notification_type AS ENUM ('like', 'comment', 'follow', 'new_post', 'system', 'message');
CREATE TYPE report_status AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE report_target_type AS ENUM ('product', 'feed', 'comment', 'studio', 'user');
CREATE TYPE studio_status AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE user_role AS ENUM ('user', 'studio', 'admin');

-- admin_logs
CREATE TABLE admin_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  action character varying(50) NOT NULL,
  target_type character varying(50),
  target_id character varying(100),
  old_value jsonb,
  new_value jsonb,
  ip character varying(45),
  user_agent text,
  created_at timestamp without time zone DEFAULT now()
);

-- announcements
CREATE TABLE announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title character varying(200) NOT NULL,
  content text NOT NULL,
  type character varying(20) DEFAULT 'info'::character varying NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  expires_at timestamp without time zone
);

-- categories
CREATE TABLE categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key character varying(50) NOT NULL,
  label character varying(50) NOT NULL,
  sort_order integer DEFAULT 0,
  CONSTRAINT categories_key_unique UNIQUE (key)
);

-- conversations
CREATE TABLE conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  target_id uuid NOT NULL,
  target_type conversation_target_type NOT NULL,
  last_message text,
  last_message_at timestamp without time zone,
  unread_count integer DEFAULT 0 NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL
);

-- custom_orders
CREATE TABLE custom_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_no character varying(32) NOT NULL,
  user_id uuid NOT NULL,
  product_id uuid NOT NULL,
  studio_id uuid NOT NULL,
  status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
  ai_analysis jsonb,
  user_measurements jsonb,
  requirements text,
  reference_images jsonb DEFAULT '[]'::jsonb,
  deposit_amount numeric,
  total_amount numeric,
  deposit_paid_at timestamp without time zone,
  wx_prepay_id character varying(128),
  wx_transaction_id character varying(64),
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  CONSTRAINT custom_orders_order_no_unique UNIQUE (order_no)
);

-- feed_collects
CREATE TABLE feed_collects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  feed_item_id uuid NOT NULL,
  created_at timestamp without time zone DEFAULT now()
);

-- feed_comment_likes
CREATE TABLE feed_comment_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  comment_id uuid NOT NULL,
  created_at timestamp without time zone DEFAULT now()
);

-- feed_comments
CREATE TABLE feed_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feed_item_id uuid NOT NULL,
  user_id uuid NOT NULL,
  parent_id uuid,
  reply_to_id uuid,
  content text NOT NULL,
  likes integer DEFAULT 0,
  is_deleted boolean DEFAULT false,
  created_at timestamp without time zone DEFAULT now()
);

-- feed_items
CREATE TABLE feed_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL,
  image text,
  images jsonb DEFAULT '[]'::jsonb,
  tag character varying(50) NOT NULL,
  title character varying(200) NOT NULL,
  "desc" text,
  topics jsonb DEFAULT '[]'::jsonb,
  likes integer DEFAULT 0,
  comments integer DEFAULT 0,
  collects integer DEFAULT 0,
  views integer DEFAULT 0,
  product_ids jsonb DEFAULT '[]'::jsonb,
  published_at timestamp without time zone DEFAULT now(),
  hidden boolean DEFAULT false,
  is_deleted boolean DEFAULT false,
  created_at timestamp without time zone DEFAULT now()
);

-- feed_likes
CREATE TABLE feed_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  feed_item_id uuid NOT NULL,
  created_at timestamp without time zone DEFAULT now()
);

-- flash_sales
CREATE TABLE flash_sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL,
  flash_price numeric NOT NULL,
  stock integer DEFAULT 0 NOT NULL,
  sold integer DEFAULT 0 NOT NULL,
  starts_at timestamp without time zone NOT NULL,
  ends_at timestamp without time zone NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamp without time zone DEFAULT now()
);

-- messages
CREATE TABLE messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL,
  sender_id uuid NOT NULL,
  content text NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL
);

-- notifications
CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  type notification_type NOT NULL,
  title character varying(200) NOT NULL,
  content text,
  avatar character varying(500),
  target_id uuid,
  target_type character varying(50),
  read boolean DEFAULT false NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL
);

-- order_items
CREATE TABLE order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  product_id uuid NOT NULL,
  snapshot jsonb NOT NULL,
  color character varying(50),
  size character varying(20),
  qty integer DEFAULT 1 NOT NULL,
  price numeric NOT NULL,
  created_at timestamp without time zone DEFAULT now()
);

-- orders
CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  order_no character varying(32) NOT NULL,
  status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
  total_amount numeric NOT NULL,
  pay_method character varying(20),
  pay_time timestamp without time zone,
  wx_prepay_id character varying(128),
  wx_transaction_id character varying(64),
  address jsonb,
  remark text,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  CONSTRAINT orders_order_no_unique UNIQUE (order_no)
);

-- outfits
CREATE TABLE outfits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  reason text NOT NULL,
  item_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
  image_url text,
  created_at timestamp without time zone DEFAULT now() NOT NULL
);

-- product_comment_likes
CREATE TABLE product_comment_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  comment_id uuid NOT NULL,
  created_at timestamp without time zone DEFAULT now()
);

-- product_comments
CREATE TABLE product_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL,
  user_id uuid NOT NULL,
  parent_id uuid,
  reply_to_id uuid,
  content text NOT NULL,
  likes integer DEFAULT 0,
  created_at timestamp without time zone DEFAULT now()
);

-- products
CREATE TABLE products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name character varying(200) NOT NULL,
  "desc" text,
  price numeric NOT NULL,
  original_price numeric,
  image text NOT NULL,
  images jsonb DEFAULT '[]'::jsonb,
  tag character varying(50),
  category_key character varying(50) NOT NULL,
  is_custom boolean DEFAULT false,
  colors jsonb DEFAULT '[]'::jsonb,
  sizes jsonb DEFAULT '[]'::jsonb,
  material character varying(200),
  studio_id uuid,
  ship_from character varying(100),
  detail text,
  sales integer DEFAULT 0,
  rating numeric,
  review_count integer DEFAULT 0,
  specs jsonb DEFAULT '[]'::jsonb,
  services jsonb DEFAULT '[]'::jsonb,
  is_active boolean DEFAULT true,
  created_at timestamp without time zone DEFAULT now()
);

-- admin_invites（管理员邀请码，仅超级管理员可签发；库里只存哈希）
CREATE TABLE admin_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash character varying(64) NOT NULL UNIQUE,
  created_by uuid NOT NULL,
  expires_at timestamp without time zone,
  used_by uuid,
  used_at timestamp without time zone,
  revoked_at timestamp without time zone,
  created_at timestamp without time zone DEFAULT now() NOT NULL
);

-- reports
CREATE TABLE reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL,
  target_type report_target_type NOT NULL,
  target_id uuid NOT NULL,
  reason character varying(100) NOT NULL,
  description text,
  status report_status DEFAULT 'pending'::report_status,
  handler_id uuid,
  handled_at timestamp without time zone,
  created_at timestamp without time zone DEFAULT now()
);

-- schedules
CREATE TABLE schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title character varying(200) NOT NULL,
  date date NOT NULL,
  start_time character varying(10),
  end_time character varying(10),
  type character varying(20) DEFAULT 'personal'::character varying,
  note text,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now()
);

-- studio_chat_settings
CREATE TABLE studio_chat_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  studio_id uuid NOT NULL,
  user_id uuid NOT NULL,
  ai_enabled boolean DEFAULT true NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL
);

-- studios
CREATE TABLE studios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name character varying(100) NOT NULL,
  avatar text,
  "desc" text,
  tags jsonb DEFAULT '[]'::jsonb,
  product_count integer DEFAULT 0,
  status studio_status DEFAULT 'pending'::studio_status,
  reject_reason text,
  applicant_id uuid,
  applied_at timestamp without time zone,
  reviewed_at timestamp without time zone,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  CONSTRAINT studios_user_id_unique UNIQUE (user_id)
);

-- style_reports
CREATE TABLE style_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  date_str character varying(10) NOT NULL,
  style_label character varying(200) NOT NULL,
  avg_vector jsonb NOT NULL,
  analysis jsonb NOT NULL,
  item_count text NOT NULL,
  created_at timestamp without time zone DEFAULT now()
);

-- system_settings
CREATE TABLE system_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key character varying(100) NOT NULL,
  value jsonb NOT NULL,
  description text,
  updated_at timestamp without time zone DEFAULT now() NOT NULL,
  CONSTRAINT system_settings_key_key UNIQUE (key)
);

-- user_follows
CREATE TABLE user_follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id uuid NOT NULL,
  following_id uuid NOT NULL,
  created_at timestamp without time zone DEFAULT now()
);

-- users
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone character varying(20),
  nickname character varying(50),
  avatar text,
  bio text,
  role user_role DEFAULT 'user'::user_role,
  last_ip character varying(45),
  last_adcode character varying(12),
  is_active boolean DEFAULT true,
  height real,
  weight real,
  bust real,
  waist real,
  hip real,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  account character varying(50),
  password_hash character varying(255),
  is_super_admin boolean DEFAULT false NOT NULL,
  CONSTRAINT users_phone_unique UNIQUE (phone)
);

-- wardrobe_items
CREATE TABLE wardrobe_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  image text NOT NULL,
  title character varying(200) NOT NULL,
  "desc" text,
  category character varying(50) NOT NULL,
  color character varying(50),
  brand character varying(100),
  purchased_at character varying(20),
  tags jsonb DEFAULT '[]'::jsonb,
  vector jsonb,
  ai_generated boolean DEFAULT false,
  ai_analysis jsonb,
  created_at timestamp without time zone DEFAULT now()
);

-- ── 外键（统一放最后，避免建表顺序依赖）──
ALTER TABLE admin_logs ADD CONSTRAINT admin_logs_admin_id_users_id_fk FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE admin_invites ADD CONSTRAINT admin_invites_created_by_users_id_fk FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE admin_invites ADD CONSTRAINT admin_invites_used_by_users_id_fk FOREIGN KEY (used_by) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE conversations ADD CONSTRAINT conversations_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE custom_orders ADD CONSTRAINT custom_orders_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE custom_orders ADD CONSTRAINT custom_orders_product_id_products_id_fk FOREIGN KEY (product_id) REFERENCES products(id);
ALTER TABLE custom_orders ADD CONSTRAINT custom_orders_studio_id_studios_id_fk FOREIGN KEY (studio_id) REFERENCES studios(id);
ALTER TABLE feed_collects ADD CONSTRAINT feed_collects_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE feed_collects ADD CONSTRAINT feed_collects_feed_item_id_feed_items_id_fk FOREIGN KEY (feed_item_id) REFERENCES feed_items(id) ON DELETE CASCADE;
ALTER TABLE feed_comment_likes ADD CONSTRAINT feed_comment_likes_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE feed_comment_likes ADD CONSTRAINT feed_comment_likes_comment_id_feed_comments_id_fk FOREIGN KEY (comment_id) REFERENCES feed_comments(id) ON DELETE CASCADE;
ALTER TABLE feed_comments ADD CONSTRAINT feed_comments_feed_item_id_feed_items_id_fk FOREIGN KEY (feed_item_id) REFERENCES feed_items(id) ON DELETE CASCADE;
ALTER TABLE feed_comments ADD CONSTRAINT feed_comments_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE feed_likes ADD CONSTRAINT feed_likes_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE feed_likes ADD CONSTRAINT feed_likes_feed_item_id_feed_items_id_fk FOREIGN KEY (feed_item_id) REFERENCES feed_items(id) ON DELETE CASCADE;
ALTER TABLE flash_sales ADD CONSTRAINT flash_sales_product_id_products_id_fk FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;
ALTER TABLE messages ADD CONSTRAINT messages_conversation_id_conversations_id_fk FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE;
ALTER TABLE messages ADD CONSTRAINT messages_sender_id_users_id_fk FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE notifications ADD CONSTRAINT notifications_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE order_items ADD CONSTRAINT order_items_order_id_orders_id_fk FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE;
ALTER TABLE order_items ADD CONSTRAINT order_items_product_id_products_id_fk FOREIGN KEY (product_id) REFERENCES products(id);
ALTER TABLE orders ADD CONSTRAINT orders_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE outfits ADD CONSTRAINT outfits_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE product_comment_likes ADD CONSTRAINT product_comment_likes_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE product_comment_likes ADD CONSTRAINT product_comment_likes_comment_id_product_comments_id_fk FOREIGN KEY (comment_id) REFERENCES product_comments(id) ON DELETE CASCADE;
ALTER TABLE product_comments ADD CONSTRAINT product_comments_product_id_products_id_fk FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;
ALTER TABLE product_comments ADD CONSTRAINT product_comments_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE products ADD CONSTRAINT products_studio_id_studios_id_fk FOREIGN KEY (studio_id) REFERENCES studios(id);
ALTER TABLE reports ADD CONSTRAINT reports_reporter_id_users_id_fk FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE reports ADD CONSTRAINT reports_handler_id_users_id_fk FOREIGN KEY (handler_id) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE schedules ADD CONSTRAINT schedules_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE studio_chat_settings ADD CONSTRAINT studio_chat_settings_studio_id_studios_id_fk FOREIGN KEY (studio_id) REFERENCES studios(id) ON DELETE CASCADE;
ALTER TABLE studio_chat_settings ADD CONSTRAINT studio_chat_settings_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE studios ADD CONSTRAINT studios_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE studios ADD CONSTRAINT studios_applicant_id_users_id_fk FOREIGN KEY (applicant_id) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE style_reports ADD CONSTRAINT style_reports_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE user_follows ADD CONSTRAINT user_follows_follower_id_users_id_fk FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE user_follows ADD CONSTRAINT user_follows_following_id_users_id_fk FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE wardrobe_items ADD CONSTRAINT wardrobe_items_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

-- ── 索引 ──
CREATE INDEX idx_admin_invites_created_at ON public.admin_invites USING btree (created_at DESC);
CREATE INDEX idx_announcements_is_active_sort_order ON public.announcements USING btree (is_active, sort_order);
CREATE INDEX idx_announcements_expires_at ON public.announcements USING btree (expires_at);
CREATE UNIQUE INDEX conversations_user_target_idx ON public.conversations USING btree (user_id, target_id, target_type);
CREATE INDEX custom_orders_user_idx ON public.custom_orders USING btree (user_id);
CREATE INDEX custom_orders_studio_status_idx ON public.custom_orders USING btree (studio_id, status);
CREATE UNIQUE INDEX flash_sales_product_id_idx ON public.flash_sales USING btree (product_id);
CREATE UNIQUE INDEX messages_conversation_created_idx ON public.messages USING btree (conversation_id, created_at);
CREATE UNIQUE INDEX notifications_user_created_idx ON public.notifications USING btree (user_id, created_at);
CREATE INDEX outfits_user_id_idx ON public.outfits USING btree (user_id);
CREATE INDEX schedules_user_date_idx ON public.schedules USING btree (user_id, date);
CREATE UNIQUE INDEX studio_chat_settings_studio_user_idx ON public.studio_chat_settings USING btree (studio_id, user_id);
CREATE INDEX idx_system_settings_key ON public.system_settings USING btree (key);
CREATE UNIQUE INDEX user_follows_unique_idx ON public.user_follows USING btree (follower_id, following_id);
CREATE UNIQUE INDEX users_account_idx ON public.users USING btree (account) WHERE (account IS NOT NULL);
--
-- PostgreSQL database dump
--

\restrict OsiGq9iD4RMvsXrkSOhyEkgUkTghffymkzagemVuZxlvh2ehGv6kaLoBd5vlotD

-- Dumped from database version 17.9
-- Dumped by pg_dump version 17.9

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: drizzle; Type: SCHEMA; Schema: -; Owner: postgres
--

CREATE SCHEMA drizzle;


ALTER SCHEMA drizzle OWNER TO postgres;

--
-- Name: conversation_target_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.conversation_target_type AS ENUM (
    'user',
    'studio'
);


ALTER TYPE public.conversation_target_type OWNER TO postgres;

--
-- Name: notification_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.notification_type AS ENUM (
    'like',
    'comment',
    'follow',
    'new_post',
    'system',
    'message'
);


ALTER TYPE public.notification_type OWNER TO postgres;

--
-- Name: report_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.report_status AS ENUM (
    'pending',
    'approved',
    'rejected'
);


ALTER TYPE public.report_status OWNER TO postgres;

--
-- Name: report_target_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.report_target_type AS ENUM (
    'product',
    'feed',
    'comment',
    'studio',
    'user'
);


ALTER TYPE public.report_target_type OWNER TO postgres;

--
-- Name: studio_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.studio_status AS ENUM (
    'pending',
    'approved',
    'rejected'
);


ALTER TYPE public.studio_status OWNER TO postgres;

--
-- Name: user_role; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.user_role AS ENUM (
    'user',
    'studio',
    'admin'
);


ALTER TYPE public.user_role OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: __drizzle_migrations; Type: TABLE; Schema: drizzle; Owner: postgres
--

CREATE TABLE drizzle.__drizzle_migrations (
    id integer NOT NULL,
    hash text NOT NULL,
    created_at bigint
);


ALTER TABLE drizzle.__drizzle_migrations OWNER TO postgres;

--
-- Name: __drizzle_migrations_id_seq; Type: SEQUENCE; Schema: drizzle; Owner: postgres
--

CREATE SEQUENCE drizzle.__drizzle_migrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE drizzle.__drizzle_migrations_id_seq OWNER TO postgres;

--
-- Name: __drizzle_migrations_id_seq; Type: SEQUENCE OWNED BY; Schema: drizzle; Owner: postgres
--

ALTER SEQUENCE drizzle.__drizzle_migrations_id_seq OWNED BY drizzle.__drizzle_migrations.id;


--
-- Name: announcements; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.announcements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title character varying(200) NOT NULL,
    content text NOT NULL,
    type character varying(20) DEFAULT 'info'::character varying NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    expires_at timestamp without time zone,
    CONSTRAINT announcements_type_check CHECK (((type)::text = ANY ((ARRAY['info'::character varying, 'warning'::character varying, 'error'::character varying])::text[])))
);


ALTER TABLE public.announcements OWNER TO postgres;

--
-- Name: categories; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key character varying(50) NOT NULL,
    label character varying(50) NOT NULL,
    sort_order integer DEFAULT 0
);


ALTER TABLE public.categories OWNER TO postgres;

--
-- Name: custom_orders; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.custom_orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_no character varying(32) NOT NULL,
    user_id uuid NOT NULL,
    product_id uuid NOT NULL,
    studio_id uuid NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    ai_analysis jsonb,
    user_measurements jsonb,
    requirements text,
    reference_images jsonb DEFAULT '[]'::jsonb,
    deposit_amount numeric(10,2),
    total_amount numeric(10,2),
    deposit_paid_at timestamp without time zone,
    wx_prepay_id character varying(128),
    wx_transaction_id character varying(64),
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.custom_orders OWNER TO postgres;

--
-- Name: feed_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.feed_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    author_id uuid NOT NULL,
    image text NOT NULL,
    images jsonb DEFAULT '[]'::jsonb,
    tag character varying(50) NOT NULL,
    title character varying(200) NOT NULL,
    "desc" text,
    topics jsonb DEFAULT '[]'::jsonb,
    likes integer DEFAULT 0,
    comments integer DEFAULT 0,
    collects integer DEFAULT 0,
    tall boolean DEFAULT false,
    product_ids jsonb DEFAULT '[]'::jsonb,
    published_at timestamp without time zone DEFAULT now(),
    created_at timestamp without time zone DEFAULT now(),
    views integer DEFAULT 0
);


ALTER TABLE public.feed_items OWNER TO postgres;

--
-- Name: feed_likes; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.feed_likes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    feed_item_id uuid NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.feed_likes OWNER TO postgres;

--
-- Name: products; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.products (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(200) NOT NULL,
    "desc" text,
    price numeric(10,2) NOT NULL,
    original_price numeric(10,2),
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
    rating numeric(3,2),
    review_count integer DEFAULT 0,
    specs jsonb DEFAULT '[]'::jsonb,
    services jsonb DEFAULT '[]'::jsonb,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.products OWNER TO postgres;

--
-- Name: reports; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.reports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reporter_id uuid NOT NULL,
    target_type character varying(20) NOT NULL,
    target_id uuid NOT NULL,
    reason character varying(100) NOT NULL,
    description text,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    handler_id uuid,
    handled_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT reports_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'approved'::character varying, 'rejected'::character varying])::text[]))),
    CONSTRAINT reports_target_type_check CHECK (((target_type)::text = ANY ((ARRAY['product'::character varying, 'feed'::character varying, 'comment'::character varying, 'user'::character varying])::text[])))
);


ALTER TABLE public.reports OWNER TO postgres;

--
-- Name: schedules; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.schedules (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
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


ALTER TABLE public.schedules OWNER TO postgres;

--
-- Name: studios; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.studios (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(100) NOT NULL,
    avatar text,
    "desc" text,
    product_count integer DEFAULT 0,
    tags jsonb DEFAULT '[]'::jsonb,
    applicant_id uuid,
    applied_at timestamp without time zone,
    reviewed_at timestamp without time zone
);


ALTER TABLE public.studios OWNER TO postgres;

--
-- Name: system_settings; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.system_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key character varying(100) NOT NULL,
    value jsonb NOT NULL,
    description text,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.system_settings OWNER TO postgres;

--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    phone character varying(20) NOT NULL,
    nickname character varying(50),
    avatar text,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.users OWNER TO postgres;

--
-- Name: wardrobe_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.wardrobe_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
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
    created_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.wardrobe_items OWNER TO postgres;

--
-- Name: __drizzle_migrations id; Type: DEFAULT; Schema: drizzle; Owner: postgres
--

ALTER TABLE ONLY drizzle.__drizzle_migrations ALTER COLUMN id SET DEFAULT nextval('drizzle.__drizzle_migrations_id_seq'::regclass);


--
-- Data for Name: __drizzle_migrations; Type: TABLE DATA; Schema: drizzle; Owner: postgres
--

COPY drizzle.__drizzle_migrations (id, hash, created_at) FROM stdin;
1	39dcfe72b730db083b8f3d31a617b358da09dab1fb8bc90d21a0aec2db531a00	1774873596304
\.


--
-- Data for Name: announcements; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.announcements (id, title, content, type, is_active, sort_order, created_at, expires_at) FROM stdin;
\.


--
-- Data for Name: categories; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.categories (id, key, label, sort_order) FROM stdin;
\.


--
-- Data for Name: custom_orders; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.custom_orders (id, order_no, user_id, product_id, studio_id, status, ai_analysis, user_measurements, requirements, reference_images, deposit_amount, total_amount, deposit_paid_at, wx_prepay_id, wx_transaction_id, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: feed_items; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.feed_items (id, author_id, image, images, tag, title, "desc", topics, likes, comments, collects, tall, product_ids, published_at, created_at, views) FROM stdin;
\.


--
-- Data for Name: feed_likes; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.feed_likes (id, user_id, feed_item_id, created_at) FROM stdin;
\.


--
-- Data for Name: products; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.products (id, name, "desc", price, original_price, image, images, tag, category_key, is_custom, colors, sizes, material, studio_id, ship_from, detail, sales, rating, review_count, specs, services, is_active, created_at) FROM stdin;
\.


--
-- Data for Name: reports; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.reports (id, reporter_id, target_type, target_id, reason, description, status, handler_id, handled_at, created_at) FROM stdin;
\.


--
-- Data for Name: schedules; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.schedules (id, user_id, title, date, start_time, end_time, type, note, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: studios; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.studios (id, name, avatar, "desc", product_count, tags, applicant_id, applied_at, reviewed_at) FROM stdin;
\.


--
-- Data for Name: system_settings; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.system_settings (id, key, value, description, updated_at) FROM stdin;
273cc8bc-12c7-41f0-8df0-5ee8f0c2ed0a	site_name	"FabriX"	站点名称	2026-05-24 21:51:17.444449
5cdb41a9-1825-44dd-8bc6-d3eabc351ec8	site_logo	""	站点 Logo	2026-05-24 21:51:17.449299
79df2e38-5cac-49cc-9fc7-549ae499fb85	site_description	"AI 时尚穿搭平台"	站点描述	2026-05-24 21:51:17.450875
826d91b3-fefa-442a-a63b-7f31374983aa	contact_email	"admin@fabrix.com"	联系邮箱	2026-05-24 21:51:17.451977
bd99d35d-5d7c-422c-95ef-3c2d4dd617aa	contact_phone	""	联系电话	2026-05-24 21:51:17.452537
5c3e2b03-62ce-4350-a554-5047d66a7416	registration_enabled	true	是否开放注册	2026-05-24 21:51:17.453103
02cdd650-7f4c-4247-ac25-d57ddf8de5b1	studio_apply_enabled	true	是否开放工作室申请	2026-05-24 21:51:17.453657
1d646507-fbfd-4c5d-b202-28c8637140b1	banners	[]	轮播图配置	2026-05-24 21:51:17.454067
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.users (id, phone, nickname, avatar, is_active, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: wardrobe_items; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.wardrobe_items (id, user_id, image, title, "desc", category, color, brand, purchased_at, tags, vector, ai_generated, created_at) FROM stdin;
\.


--
-- Name: __drizzle_migrations_id_seq; Type: SEQUENCE SET; Schema: drizzle; Owner: postgres
--

SELECT pg_catalog.setval('drizzle.__drizzle_migrations_id_seq', 1, true);


--
-- Name: __drizzle_migrations __drizzle_migrations_pkey; Type: CONSTRAINT; Schema: drizzle; Owner: postgres
--

ALTER TABLE ONLY drizzle.__drizzle_migrations
    ADD CONSTRAINT __drizzle_migrations_pkey PRIMARY KEY (id);


--
-- Name: announcements announcements_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_pkey PRIMARY KEY (id);


--
-- Name: categories categories_key_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_key_unique UNIQUE (key);


--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);


--
-- Name: custom_orders custom_orders_order_no_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.custom_orders
    ADD CONSTRAINT custom_orders_order_no_key UNIQUE (order_no);


--
-- Name: custom_orders custom_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.custom_orders
    ADD CONSTRAINT custom_orders_pkey PRIMARY KEY (id);


--
-- Name: feed_items feed_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.feed_items
    ADD CONSTRAINT feed_items_pkey PRIMARY KEY (id);


--
-- Name: feed_likes feed_likes_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.feed_likes
    ADD CONSTRAINT feed_likes_pkey PRIMARY KEY (id);


--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);


--
-- Name: reports reports_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.reports
    ADD CONSTRAINT reports_pkey PRIMARY KEY (id);


--
-- Name: schedules schedules_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.schedules
    ADD CONSTRAINT schedules_pkey PRIMARY KEY (id);


--
-- Name: studios studios_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.studios
    ADD CONSTRAINT studios_pkey PRIMARY KEY (id);


--
-- Name: system_settings system_settings_key_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_key_key UNIQUE (key);


--
-- Name: system_settings system_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_pkey PRIMARY KEY (id);


--
-- Name: users users_phone_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_phone_unique UNIQUE (phone);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: wardrobe_items wardrobe_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.wardrobe_items
    ADD CONSTRAINT wardrobe_items_pkey PRIMARY KEY (id);


--
-- Name: custom_orders_studio_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX custom_orders_studio_status_idx ON public.custom_orders USING btree (studio_id, status);


--
-- Name: custom_orders_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX custom_orders_user_idx ON public.custom_orders USING btree (user_id);


--
-- Name: idx_announcements_expires_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_announcements_expires_at ON public.announcements USING btree (expires_at);


--
-- Name: idx_announcements_is_active_sort_order; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_announcements_is_active_sort_order ON public.announcements USING btree (is_active, sort_order);


--
-- Name: idx_reports_reporter_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_reports_reporter_id ON public.reports USING btree (reporter_id);


--
-- Name: idx_reports_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_reports_status ON public.reports USING btree (status);


--
-- Name: idx_reports_target_type_target_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_reports_target_type_target_id ON public.reports USING btree (target_type, target_id);


--
-- Name: idx_studios_applicant_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_studios_applicant_id ON public.studios USING btree (applicant_id);


--
-- Name: idx_studios_applied_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_studios_applied_at ON public.studios USING btree (applied_at);


--
-- Name: idx_system_settings_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_system_settings_key ON public.system_settings USING btree (key);


--
-- Name: schedules_user_date_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX schedules_user_date_idx ON public.schedules USING btree (user_id, date);


--
-- Name: custom_orders custom_orders_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.custom_orders
    ADD CONSTRAINT custom_orders_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id);


--
-- Name: custom_orders custom_orders_studio_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.custom_orders
    ADD CONSTRAINT custom_orders_studio_id_fkey FOREIGN KEY (studio_id) REFERENCES public.studios(id);


--
-- Name: custom_orders custom_orders_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.custom_orders
    ADD CONSTRAINT custom_orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: feed_items feed_items_author_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.feed_items
    ADD CONSTRAINT feed_items_author_id_users_id_fk FOREIGN KEY (author_id) REFERENCES public.users(id);


--
-- Name: feed_likes feed_likes_feed_item_id_feed_items_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.feed_likes
    ADD CONSTRAINT feed_likes_feed_item_id_feed_items_id_fk FOREIGN KEY (feed_item_id) REFERENCES public.feed_items(id) ON DELETE CASCADE;


--
-- Name: feed_likes feed_likes_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.feed_likes
    ADD CONSTRAINT feed_likes_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: products products_studio_id_studios_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_studio_id_studios_id_fk FOREIGN KEY (studio_id) REFERENCES public.studios(id);


--
-- Name: reports reports_handler_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.reports
    ADD CONSTRAINT reports_handler_id_fkey FOREIGN KEY (handler_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: reports reports_reporter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.reports
    ADD CONSTRAINT reports_reporter_id_fkey FOREIGN KEY (reporter_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: schedules schedules_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.schedules
    ADD CONSTRAINT schedules_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: studios studios_applicant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.studios
    ADD CONSTRAINT studios_applicant_id_fkey FOREIGN KEY (applicant_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: wardrobe_items wardrobe_items_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.wardrobe_items
    ADD CONSTRAINT wardrobe_items_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict OsiGq9iD4RMvsXrkSOhyEkgUkTghffymkzagemVuZxlvh2ehGv6kaLoBd5vlotD


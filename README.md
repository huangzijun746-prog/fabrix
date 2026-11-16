<div align="center">

# 衣见倾心智能穿搭平台 V1.0

**AI 智能衣橱 × AI 智能搭配 × 时尚社区 的一体化 Web 应用**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Java](https://img.shields.io/badge/Java-17-ED8B00?logo=openjdk&logoColor=white)](https://openjdk.org/)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6.x-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Spring_Boot](https://img.shields.io/badge/Spring_Boot-3.2.5-6DB33F?logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.x-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

</div>

---

## 目录

- [1. 项目概述](#1-项目概述)
- [2. 系统架构](#2-系统架构)
  - [2.1 整体架构](#21-整体架构)
  - [2.2 技术栈](#22-技术栈)
  - [2.3 目录结构](#23-目录结构)
- [3. 核心功能模块](#3-核心功能模块)
  - [3.0 落地页](#30-落地页)
  - [3.1 账号与认证](#31-账号与认证)
  - [3.2 AI 智能衣橱](#32-ai-智能衣橱)
  - [3.3 AI 智能搭配](#33-ai-智能搭配)
  - [3.4 时尚社交 Feed](#34-时尚社交-feed)
  - [3.5 AI 能力](#35-ai-能力)
  - [3.6 个人中心](#36-个人中心)
  - [3.7 日程与天气](#37-日程与天气)
- [4. 数据模型](#4-数据模型)
- [5. 快速开始](#5-快速开始)
  - [5.1 环境要求](#51-环境要求)
  - [5.2 后端部署](#52-后端部署)
  - [5.3 前端部署](#53-前端部署)
  - [5.4 环境变量说明](#54-环境变量说明)
- [6. API 设计](#6-api-设计)
- [7. 设计决策与工程实践](#7-设计决策与工程实践)
- [8. 项目范围](#8-项目范围)
- [9. 许可证](#9-许可证)

---

## 1. 项目概述

**衣见倾心智能穿搭平台**（简称「衣见倾心」）是一个面向个人穿搭场景的全栈 Web 应用。平台以 **AI 为核心**，串联服装「识别 → 管理 → 搭配 → 分享」的闭环，为用户提供数字衣橱、AI 智能搭配、时尚社区分享的一体化体验。

### 核心理念

每个人都有自己的衣橱，但不是每个人都知道怎么穿好它。衣见倾心让 AI 贯穿始终：

```
┌──────────────────────────────────────────────────────────────┐
│                                                              │
│   识别 ──→ 管理 ──→ 搭配 ──→ 分享                          │
│    ↑        AI       AI       AI            ↑                │
│    │      Vision   Wardrobe  Outfit / 生图   │                │
│    │      识别     分类管理   + 天气/日程      │                │
│    └──────────────── 反馈闭环 ───────────────┘                │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

### 解决的问题

| 痛点 | 衣见倾心的解决方案 |
|------|-------------------|
| 衣橱管理混乱，不知道有什么衣服 | AI Vision 自动识别分类，构建数字衣橱 |
| 每天不知道穿什么 | 基于衣橱 + 天气 + 日程的 AI 搭配推荐 |
| 想分享穿搭却没有合适的配图 | AI 生图（预制模板 + 自由提示词）生成穿搭效果图 |
| 缺少穿搭交流与灵感来源 | Feed 流 + 点赞/收藏/评论/关注体系 |

---

## 2. 系统架构

### 2.1 整体架构

```
                    ┌─────────────────────────────────┐
                    │         Client (Browser)         │
                    │   React 18 + HeroUI + Zustand    │
                    └──────────────┬──────────────────┘
                                   │ HTTP
                                   ▼
                    ┌──────────────────────────────────┐
                    │      API Gateway (Spring Boot)   │
                    │  CORS · JWT · Response 统一格式    │
                    ├──────────────────────────────────┤
                    │   Controller（6 个路由模块）       │
                    ├──────────────────────────────────┤
                    │   Service Layer（业务逻辑）         │
                    ├──────────────┬────────────────────┤
                    │  PostgreSQL   │       Redis         │
                    │  (主数据库)    │ (缓存 / 验证码 / 黑名单)│
                    └──────────────┴────────────────────┘
                                   │
                    ┌──────────────┴────────────────────┐
                    │         External Services          │
                    │ ───────────────────────────────── │
                    │ · SenseAudio（自研·文本/视觉）      │
                    │ · 智谱 BigModel（兜底·文本/生图）    │
                    │ · 阿里云 OSS（图片对象存储）        │
                    │ · 高德地图 AMap（天气/定位）        │
                    │ · 短信网关（可选，真实验证码）      │
                    └────────────────────────────────────┘
```

### 2.2 技术栈

#### 后端 (`fabrix-spring`)

| 分类 | 技术 | 说明 |
|------|------|------|
| 运行时 | **Java 17** | — |
| Web 框架 | **Spring Boot 3.2.5** | Web + Validation + JPA |
| 数据访问 | **Spring Data JPA** | 实体映射 + Repository |
| 主数据库 | **PostgreSQL** | 核心业务数据（用户、衣橱、搭配、社区内容等） |
| 缓存 | **Redis (Spring Data Redis)** | 缓存、验证码、Token 黑名单、浏览量计数 |
| 认证 | **JWT（jjwt）+ BouncyCastle** | 双 Token（Access + Refresh）+ AES 加密载荷（scrypt 派生密钥） |
| 参数校验 | **Jakarta Bean Validation** | 请求参数运行时校验 |
| 密码 | **BouncyCastle scrypt** | 加盐哈希，账号密码登录（与历史数据兼容） |
| 日志 | **Spring Boot Logging** | 控制台结构化日志 |

#### 前端 (`fabrix-react`)

| 分类 | 技术 | 说明 |
|------|------|------|
| 框架 | **React 18.3** | 函数组件 + Hooks |
| 构建 | **Vite 6** | 极速 HMR + 按需编译 |
| UI 库 | **HeroUI** | 基于 Tailwind 的组件库，按组件粒度引入 |
| 样式 | **Tailwind CSS 4** | 原子化 CSS |
| 状态管理 | **Zustand 5** | 轻量级、可持久化状态 |
| 路由 | **React Router 6** | 懒加载 + 路由守卫 |
| 动画 | **CSS 关键帧 + Tailwind 工具类** | 定义在 `styles/globals.css`，无额外运行时依赖 |
| 图标 | **lucide-react** | 线性图标 |

### 2.3 目录结构

```
衣见倾心智能穿搭平台/
├── fabrix-spring/                       # 后端服务（Spring Boot 3.2.5 / Java 17）
│   ├── src/main/java/com/yijianqinxin/
│   │   ├── FabrixApplication.java       # 应用入口
│   │   ├── controller/                  # 控制器层（HTTP 入口）
│   │   │   ├── UserController.java      # 认证 / 用户 / 社交
│   │   │   ├── WardrobeController.java  # 衣橱 / AI 识图 / AI 搭配 / 点评 / 收藏
│   │   │   ├── FeedController.java      # 社区 Feed / 评论 / 日程 / 天气
│   │   │   ├── AiController.java        # AI 润色（SSE 流式）/ 生图
│   │   │   ├── UploadController.java    # 图片上传（OSS）
│   │   │   └── SettingsController.java  # 系统设置
│   │   ├── service/                     # 业务逻辑层
│   │   │   ├── UsersService.java        # 用户 / 注册登录 / 社交
│   │   │   ├── WardrobeService.java     # 智能衣橱 + AI 识图/搭配 + 确定性兜底规则
│   │   │   ├── FeedService.java         # Feed / 点赞 / 收藏 / 天气
│   │   │   ├── FeedCommentService.java  # Feed 评论
│   │   │   ├── ScheduleService.java     # 日程
│   │   │   ├── AiService.java           # AI 文案润色（SSE）
│   │   │   ├── AiImageService.java      # AI 生图 + OSS 转存
│   │   │   ├── UploadService.java       # 阿里云 OSS 上传（V1 签名）
│   │   │   ├── NotificationService.java # 站内通知（静默写库）
│   │   │   └── TokenManager.java        # Token 签发 / 刷新 / 黑名单
│   │   ├── entity/ + repository/        # JPA 实体 + Spring Data Repository
│   │   ├── security/                    # 认证拦截器 / scrypt 兼容 / 密码
│   │   ├── ai/                          # AI 客户端（多供应商 failover）+ 提示词
│   │   ├── dto/                         # 请求/响应 DTO + Bean Validation
│   │   ├── common/                      # 统一响应 / 全局异常
│   │   └── config/                      # CORS / 认证配置 / 请求 ID
│   ├── db/schema.sql                    # 全量建表脚本（28 表，空库直接执行）
│   └── src/main/resources/application.yml
│
├── fabrix-react/                       # 前端应用
│   ├── src/
│   │   ├── App.tsx                     # 应用根组件
│   │   ├── routes/                     # 路由配置 + 守卫
│   │   │   ├── index.tsx               # 路由表
│   │   │   └── guards/                 # require-auth / require-guest
│   │   ├── layouts/                    # 布局（public-layout / app-shell）
│   │   ├── pages/                      # 页面组件
│   │   │   ├── index.tsx               # 落地页（仅首屏）
│   │   │   ├── login.tsx / register.tsx
│   │   │   ├── feed.tsx / feed-detail.tsx
│   │   │   ├── wardrobe.tsx            # 我的衣橱
│   │   │   ├── outfit.tsx              # AI 搭配
│   │   │   ├── profile.tsx / user-profile.tsx / my-posts.tsx
│   │   │   └── follows.tsx / wishlist.tsx
│   │   ├── components/                 # 可复用组件
│   │   ├── sections/                   # 首屏与 Feed 的页面区块
│   │   ├── store/                      # Zustand 状态（auth / cache / feed / feed-like）
│   │   ├── hooks/                      # 自定义 Hooks
│   │   ├── api/                        # 接口封装
│   │   └── lib/                        # 工具库（HTTP 客户端等）
│   └── public/
│
└── README.md
```

---

## 3. 核心功能模块

### 3.0 落地页

落地页只有**首屏**一屏，不再向下滚动：

- 纯白底 + 弥散散景光斑（与登录 / 注册页共用同一份参数，全站同一套空气感）
- 品牌结形标记 + 平台名 + 一句话主张 + 一个主操作「开始体验」
- 右上角固定「登录 / 注册」入口

产品介绍内容从落地页移除后，用户进入首页只有一条路径：直接开始体验。

### 3.1 账号与认证

登录页采用**双 Tab**：虚拟验证码登录 / 账号密码登录，并提供账号密码注册。

| 方式 | 流程 |
|------|------|
| **虚拟验证码登录** | 前端生成 6 位随机码并展示 → 上报 `POST /users/otp/virtual`（服务端缓存到 Redis，不发送真实短信）→ 提交 `POST /users` 校验登录 |
| **账号密码登录** | `POST /users/login/password`，密码使用 **scrypt** 加盐哈希校验 |
| **注册** | `POST /users/register`，创建账号（account + passwordHash） |

> 说明：演示环境默认走虚拟验证码（不依赖真实短信）；如需接入真实短信网关，可在 `UsersService` 的验证码发送处扩展。

- **双 Token**：Access Token（短期）+ Refresh Token（长期），前端 401 自动静默续签
- **Token 载荷加密**：JWT payload 使用 AES 加密
- **Redis 黑名单**：支持即时吊销已发放的 Token

### 3.2 AI 智能衣橱

```
拍照/上传 ──→ AI Vision 识别 ──→ 自动填充：
                                  ├── 服装名称 & 分类
                                  ├── 色调 & 标签
                                  ├── 风格向量（5 维）
                                  │   formal ─── 正式度
                                  │   minimal ── 极简度
                                  │   street ─── 街头度
                                  │   classic ── 经典度
                                  │   cool ───── 色调冷暖
                                  └── 详细风格分析 & 搭配建议
```

**5 维风格向量** 将每件服装映射到 5 个风格维度的 `[0, 100]` 整数，用于：
- 今日搭配推荐的风格一致性约束
- AI 搭配方案的排序权重

### 3.3 AI 智能搭配

- **今日搭配**：结合衣橱单品 + 当日天气 + 近期日程，生成一套「今日穿搭」方案，附搭配理由
- **换一套**：强制重新生成（绕过当日 Redis 缓存）
- **效果图生成**：以搭配单品为提示词，调用 AI 生图渲染穿搭效果图
- **搭配收藏**：收藏满意的搭配方案，形成个人搭配集，支持删除

#### 穿搭点评

两个入口共用一套评分口径，保证同一套衣服不会因为入口不同而拿到不同分数：

| 入口 | 输入 | 点评重点 |
|------|------|---------|
| **自己搭** | 从衣橱里挑 2–8 件单品 | 配色是否协调、风格是否统一、层次与比例、场合适配 |
| **今日实拍** | 一张当天实际穿着的全身照 | 上身效果、版型是否合身、身材比例、层次感 |

输出结构化的点评结果：`score`（0–100）、一句话总评、亮点 2–3 条、可改进处 2–3 条、适合场合、一条可执行建议。

**评分口径的两个工程处理**（详见 [7.3](#73-可靠性)）：

- **结构性缺陷用确定性规则压分**：全是同类单品 → 上限 30；缺下装 → 上限 60；缺鞋 → 上限 72。这类问题能从数据直接算出来，不必依赖模型判断。
- **「今日实拍」先校验照片**：单件衣物平铺、只有局部、看不清搭配关系时直接给 20–35 分并说明原因，避免把一张商品图当成一身搭配来评。

### 3.4 时尚社交 Feed

- **瀑布流 Feed**：分页加载 + Redis 浏览量缓存（SET 去重 + 增量同步）
- **互动体系**：点赞 / 收藏 / 评论（含回复）/ 关注
- **内容发布**：多图上传 + AI 标题/描述润色 + **AI 生图** + 话题标签
- **隐私控制**：帖子隐藏 / 删除，仅作者可见隐藏内容

### 3.5 AI 能力

| 能力 | 说明 | 实现 |
|------|------|------|
| **AI 识图** | 上传服装照片，自动识别名称/分类/色调/风格向量/搭配建议 | 多模态视觉理解 |
| **文案润色** | 帖子标题/描述等多场景润色 | SSE 流式输出，场景化 Prompt |
| **AI 生图** | 预制模板（街拍/极简/场景等）+ 自由提示词 | 智谱 CogView（`/images/generations`），生成后转存 OSS |
| **AI 搭配** | 结合衣橱 + 天气 + 日程生成穿搭方案 | 结构化 JSON 输出 + Redis 缓存 |
| **AI 点评** | 对用户自选的组合或当天实拍给出打分与修改建议 | 结构化 JSON 输出 + 规则压分 |

#### 多供应商按序降级

对话能力采用**双供应商**设计，均走 OpenAI 兼容协议：

| 优先级 | 供应商 | 文本模型 | 视觉模型 |
|--------|--------|---------|---------|
| 1 | SenseAudio（公司自研） | `glm-5.3-flash` | `senseaudio-s2` |
| 2 | 智谱 BigModel（兜底） | `glm-4-flash` | `glm-4v` |

- 前一家遇到鉴权失败、余额不足、限流、**30 秒超时**或**空响应**时，自动切到下一家，并记录结构化日志（不打印密钥）
- 带图请求只会尝试配置了视觉模型的供应商，避免拿纯文本模型发图导致参数错误
- 流式接口只在建立连接阶段降级——开始输出后不再切换，避免把两家的内容拼在一起
- 两组配置任一为空即跳过该供应商，因此**只配一组也能正常运行**

生图能力独立走智谱 CogView（`cogview-3-flash`），不参与上述降级。

### 3.6 个人中心

- 个人资料查看 / 编辑
- 我的帖子（可隐藏/删除）、我的搭配、关注与粉丝、收藏列表

### 3.7 日程与天气

- **近期日程**：今日及未来日程的新增 / 编辑 / 删除（日期按**本地时区**计算，避免跨天偏移）
- **天气**：基于高德地图（AMap）及浏览器/IP 定位获取实时天气，作为 AI 搭配的上下文

---

## 4. 数据模型

系统以 **PostgreSQL** 为主库、**Redis** 为缓存，通过 Spring Data JPA 访问数据，Schema 由 `fabrix-spring/db/schema.sql` 管理。

### 核心实体关系

```
users ─────────┬────── feed_items ──┬── feed_likes
  │            │                    ├── feed_collects
  │ follows    │                    └── feed_comments
  │            │
  │            ├────── wardrobe_items ──── outfits（搭配收藏）
  │            │
  │            └────── schedules
  │
  └────────────（系统设置 / 工作室作者）──────────────────────────
```

### 用户模型

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | UUID | 主键 |
| `phone` | VARCHAR(20) | 手机号（可空，验证码登录用） |
| `account` | VARCHAR(50) | 账号（唯一，账号密码登录用） |
| `password_hash` | VARCHAR(255) | 密码哈希（scrypt `salt:hash`） |
| `nickname` | VARCHAR(50) | 昵称 |
| `role` | VARCHAR | `user` 等 |
| `height/weight` | REAL | 身高(cm) / 体重(kg) |
| `bust/waist/hip` | REAL | 胸围 / 腰围 / 臀围(cm) |

身体数据用于 AI 搭配与推荐的个性化维度。

主要数据表：`users`、`wardrobe_items`、`outfits`、`feed_items`、`feed_likes`、`feed_collects`、`feed_comments`、`schedules`、`system_settings`、`studios`。

---

## 5. 快速开始

### 5.1 环境要求

| 依赖 | 最低版本 | 必填 |
|------|---------|------|
| Java (JDK) | 17+ | ✅ |
| Maven | 3.8+ | ✅ |
| Node.js | 18+ | ✅（前端构建） |
| pnpm | 9+ | ✅ |
| PostgreSQL | 15+ | ✅ |
| Redis | 7+ | ✅ |

### 5.2 后端部署

```bash
# 1. 进入后端目录
cd fabrix-spring

# 2. 初始化数据库（全新环境执行一次即可）
psql -U postgres -c "CREATE DATABASE fabrix"
psql -U postgres -d fabrix -f db/schema.sql   # 建全部表（28 张，含枚举/外键/索引）

# 3. 配置环境变量
cp .env.example .env
# 编辑 .env：数据库连接、JWT 密钥、AI（SenseAudio 优先 / 智谱兜底）、阿里云 OSS、高德地图等
# 只配一组 AI 也能跑：AI_COMPANY_* 留空则全程走智谱，AI_API_* 留空则只用公司模型

# 4. 启动开发服务器
mvn spring-boot:run
```

服务启动后：HTTP API 地址为 `http://localhost:3100/api/v1`。

生产模式（编译后运行，推荐用于部署与验收）：

```bash
mvn -q package -DskipTests
java -jar target/fabrix-api-*.jar
```

### 5.3 前端部署

```bash
# 1. 进入前端目录
cd fabrix-react

# 2. 安装依赖
pnpm install

# 3. 配置接口地址（.env）
# VITE_API_BASE=http://127.0.0.1:3100/api

# 4. 启动开发服务器
pnpm dev
```

前端默认运行在 `http://localhost:5173`。

### 5.4 环境变量说明

<details>
<summary>点击展开完整环境变量列表</summary>

| 变量 | 必填 | 说明 |
|------|------|------|
| `PORT` | ✅ | HTTP 服务端口（默认 3100） |
| `JWT_SECRET` | ✅ | JWT 签名密钥 |
| `REFRESH_SECRET` | ✅ | Refresh Token 密钥 |
| `ENCRYPTION_KEY` | ✅ | Token 载荷加密密钥 |
| `PG_*` | ✅ | PostgreSQL 连接配置 |
| `REDIS_*` | ✅ | Redis 连接配置 |
| `AMAP_KEY` | ❌ | 高德地图 API Key（天气） |
| `AI_COMPANY_API_BASE` / `AI_COMPANY_API_KEY` / `AI_COMPANY_MODEL` / `AI_COMPANY_VISION_MODEL` | ❌ | 公司自研模型（SenseAudio），优先级最高；`VISION_MODEL` 留空则视觉任务跳过该供应商 |
| `AI_API_BASE` / `AI_API_KEY` / `AI_MODEL` / `AI_VISION_MODEL` | ❌ | 自有模型（智谱），作为兜底；视觉模型必须支持图片输入（如 `glm-4v`） |
| `AI_IMAGE_API_BASE` / `AI_IMAGE_API_KEY` / `AI_IMAGE_MODEL` | ❌ | 生图 AI（智谱 CogView，如 `cogview-3-flash`） |
| `OSS_REGION` / `OSS_BUCKET` / `OSS_ACCESS_KEY_ID` / `OSS_ACCESS_KEY_SECRET` | ❌ | 阿里云 OSS（图片上传） |
| `OSS_PUBLIC_BASE_URL` / `OSS_DIR` / `OSS_OBJECT_ACL` | ❌ | OSS 可选：自定义域名 / 目录前缀 / 对象 ACL |
| `SMS_*` | ❌ | 真实短信网关（默认用虚拟验证码，可不配） |

> **阿里云 OSS 提示**：若 Bucket 开启了「阻止公共访问」，需先在控制台关闭；本项目默认给每个上传对象打 `x-oss-object-acl: public-read`，Bucket 可保持私有。

</details>

---

## 6. API 设计

所有 API 挂载于 `/api/v1` 前缀下，采用 RESTful 风格。

| 路由前缀 | 模块 | 认证 |
|----------|------|------|
| `/users` | 注册 / 登录（验证码 / 密码）/ 资料 / 关注 | 部分 |
| `/wardrobe` | 衣橱 CRUD / AI 识图 / AI 搭配 / 搭配收藏 | ✅ |
| `/feed` | Feed CRUD / 点赞 / 收藏 / 评论 / 日程 | ✅ |
| `/ai` | AI 文案润色（SSE）/ AI 生图 | ✅ |
| `/upload` | 图片上传（阿里云 OSS） | ✅ |
| `/settings` | 系统公开设置 | 部分 |

### 统一响应格式

```json
{
  "success": true,
  "message": "操作成功",
  "data": { },
  "requestId": "uuid",
  "datetime": "2026-11-06 12:00:00"
}
```

错误响应同样包含 `success: false` 与 `message`。

---

## 7. 设计决策与工程实践

### 7.1 安全设计

- **Token 载荷加密**：JWT payload 使用 AES 加密，泄露也无法直接读取用户信息
- **双 Token 机制**：Access（短期）+ Refresh（长期），支持静默续签
- **Redis 黑名单**：登出即把 Token 的 jti 写入黑名单（剩余有效期），即时吊销
- **密码哈希**：scrypt + 随机盐，`MessageDigest.isEqual` 恒定时间比较
- **参数校验**：所有请求 DTO 均带 Bean Validation 注解，非法参数统一 422 拒绝
- **虚拟验证码**：前端生成、服务端 Redis 缓存校验，避免演示环境依赖真实短信

### 7.2 性能优化

- **Redis 缓存**：AI 搭配方案（当日缓存）、浏览量计数
- **浏览量异步计数**：Redis SET 去重 + 增量批量同步 DB
- **前端 Code-splitting**：页面 `lazy()` 懒加载，首屏仅加载必要代码

### 7.3 可靠性

- **多供应商降级**：文本 / 视觉请求按「公司自研 → 自有账号」顺序尝试，鉴权失败、余额不足、限流、30 秒超时或空响应都会触发切换
- **AI 降级**：搭配生成 AI 失败时，兜底取衣橱前若干件并给出通用理由
- **评分可解释**：点评分数由「模型判断 + 规则上限」共同决定——成不成套属于能从数据算出的硬伤（全是同类单品、缺下装、缺鞋），用确定性规则封顶，模型只负责配色、层次这类需要审美的部分；模型自报的评分档位记录在 `close` 字段中，便于排查「分数总是同一个值」一类问题
- **图床解耦**：AI 生图先下载再转存 OSS，返回永久 URL（避免第三方临时链接过期）

### 7.4 前端状态设计

采用 **Zustand + persist** 的轻量级状态管理：

| Store | 用途 | 持久化 |
|-------|------|--------|
| `auth` | 认证状态（Token + User） | ✅ localStorage |
| `cache` | 通用请求缓存（天气/日程/搭配等） | ❌ |
| `feed` | Feed 列表缓存 | ❌ |
| `feed-like` | 点赞状态乐观更新 | ❌ |

---

## 8. 项目范围

本项目定位为**聚焦的核心体验版**，只保留一条完整主线：

> **AI 智能衣橱 + AI 智能搭配 + 时尚社区 Feed + 个人中心/登录**

为保证聚焦与可维护性，以下模块**不在本版本范围内**（如需可后续扩展）：

- 电商商城（商品浏览 / 购物车 / 下单 / 支付 / 订单）
- 管理后台（Admin）与工作室后台（Studio B 端）
- 定制订单（Custom Order）与风格报告
- 私信 / 实时通知 UI / WebSocket 推送
- 举报、公告、操作日志后台
- 秒杀/闪购

---

## 9. 许可证

本项目基于 [MIT License](LICENSE) 开源。

---

<div align="center">

**衣见倾心智能穿搭平台** — _让每一件衣物，遇见对的人_

</div>

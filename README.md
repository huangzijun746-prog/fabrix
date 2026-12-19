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
  - [3.1.1 管理后台](#311-管理后台)
  - [3.2 AI 智能衣橱](#32-ai-智能衣橱)
  - [3.2.1 衣物智能抠图](#321-衣物智能抠图)
  - [3.3 AI 智能搭配](#33-ai-智能搭配)
  - [3.3.1 杂志穿搭画布](#331-杂志穿搭画布)
  - [3.4 时尚社交 Feed](#34-时尚社交-feed)
  - [3.5 AI 能力](#35-ai-能力)
  - [3.6 个人中心](#36-个人中心)
  - [3.7 日程与天气](#37-日程与天气)
  - [3.8 消息通知](#38-消息通知)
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

**衣见倾心智能穿搭平台**（简称「衣见倾心」）是一个面向个人穿搭场景的全栈 Web 应用。平台以 **AI 为核心**，串联服装「识别 → 管理 → 搭配 → 分享」的闭环，为用户提供数字衣橱、AI 智能搭配、杂志风穿搭画布与时尚社区分享的一体化体验。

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
| 随手拍的衣物背景杂乱，入库图不统一 | 浏览器端智能抠图 / 快速去底，生成透明底衣物卡 |
| 每天不知道穿什么 | 基于衣橱 + 天气 + 日程 + 身材画像的 AI 搭配推荐 |
| 想分享穿搭却没有合适的配图 | AI 生图（预制模板 + 自由提示词）生成穿搭效果图 |
| 想要杂志画报级的穿搭大片 | 独立穿搭画布：3 套主题 + 智能排版 + AI 立体叠穿重绘，导出 1080×1440 |
| 缺少穿搭交流与灵感来源 | Feed 流 + 频道筛选/搜索 + 点赞/收藏/评论/关注 + 站内通知 |

---

## 2. 系统架构

### 2.1 整体架构

```
                    ┌─────────────────────────────────┐
                    │         Client (Browser)         │
                    │   React 18 + HeroUI + Zustand    │
                    │   浏览器端抠图 / 画布渲染 (Canvas) │
                    └──────────────┬──────────────────┘
                                   │ HTTP
                                   ▼
                    ┌──────────────────────────────────┐
                    │      API Gateway (Spring Boot)   │
                    │  CORS · JWT · Response 统一格式    │
                    ├──────────────────────────────────┤
                    │   Controller（8 个路由模块）       │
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

#### 后端 (`spring`)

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

#### 前端 (`react`)

| 分类 | 技术 | 说明 |
|------|------|------|
| 框架 | **React 18.3** | 函数组件 + Hooks |
| 构建 | **Vite 6** | 极速 HMR + 按需编译 + `/api` 开发代理 |
| UI 库 | **HeroUI** | 基于 Tailwind 的组件库，按组件粒度引入 |
| 样式 | **Tailwind CSS 4** | 原子化 CSS |
| 状态管理 | **Zustand 5** | 轻量级、可持久化状态 |
| 路由 | **React Router 6** | 懒加载 + 路由守卫 |
| 动画 | **CSS 关键帧 + Tailwind 工具类** | 定义在 `styles/globals.css`，无额外运行时依赖 |
| 图标 | **lucide-react** | 线性图标 |
| 客户端智能 | **@imgly/background-removal (ISNet)** | 浏览器端 WASM 衣物抠图；加载失败自动降级为 Canvas 本地去底 |
| 图像处理 | **Canvas 2D** | 去背景、透明边裁剪、色卡提取、杂志画布合成与 PNG 导出 |

### 2.3 目录结构

```
衣见倾心智能穿搭平台/
├── spring/                       # 后端服务（Spring Boot 3.2.5 / Java 17）
│   ├── src/main/java/com/yijianqinxin/
│   │   ├── FabrixApplication.java       # 应用入口
│   │   ├── controller/                  # 控制器层（HTTP 入口）
│   │   │   ├── UserController.java      # 认证 / 找回密码 / 用户 / 社交
│   │   │   ├── WardrobeController.java  # 衣橱 / AI 识图 / AI 搭配 / 点评 / 收藏
│   │   │   ├── FeedController.java      # 社区 Feed（频道/关键词筛选）/ 评论 / 日程 / 天气
│   │   │   ├── NotificationController.java # 站内通知（未读数 / 列表 / 已读 / 删除）
│   │   │   ├── AiController.java        # AI 润色（SSE 流式）/ 生图
│   │   │   ├── UploadController.java    # 图片上传（OSS）/ 同源图片代理
│   │   │   ├── AdminController.java     # 后台管理（用户/内容/评论/举报/邀请码/日志/设置）
│   │   │   └── SettingsController.java  # 系统设置
│   │   ├── service/                     # 业务逻辑层
│   │   │   ├── UsersService.java        # 用户 / 注册登录 / 找回密码 / 社交
│   │   │   ├── WardrobeService.java     # 智能衣橱 + AI 识图/搭配/点评 + 确定性兜底规则
│   │   │   ├── FeedService.java         # Feed / 频道与关键词筛选 / 点赞 / 收藏 / 天气
│   │   │   ├── FeedCommentService.java  # Feed 评论
│   │   │   ├── ScheduleService.java     # 日程（变更后失效当日搭配缓存）
│   │   │   ├── NotificationService.java # 站内通知：写入 / 列表 / 未读计数（Redis）
│   │   │   ├── AiService.java           # AI 文案润色（SSE）
│   │   │   ├── AiImageService.java      # AI 生图（9 个模板）+ OSS 转存
│   │   │   ├── UploadService.java       # 阿里云 OSS 上传（V1 签名）+ 受信图床代理
│   │   │   ├── ReportService.java       # 举报提交与处理
│   │   │   ├── SettingsService.java     # 系统设置读写
│   │   │   └── TokenManager.java        # Token 签发 / 刷新 / 黑名单
│   │   ├── entity/ + repository/        # JPA 实体 + Spring Data Repository
│   │   ├── security/                    # 认证拦截器 / @RequireRole / scrypt 兼容 / 密码
│   │   ├── ai/                          # AI 客户端（多供应商 failover）+ 提示词（含身材画像）
│   │   ├── dto/                         # 请求/响应 DTO + Bean Validation
│   │   ├── common/                      # 统一响应 / 全局异常
│   │   └── config/                      # CORS / 认证配置 / 请求 ID
│   ├── db/schema.sql                    # 全量建表脚本（29 表，空库直接执行）
│   ├── db/admin-init.sql                # 注册开关 + 管理员提升说明
│   ├── db/admin-invite.sql              # 已有库升级：超管标记 + 邀请码表
│   ├── db/settings-seed.sql             # 站点名称 / 简介默认值（可选）
│   └── src/main/resources/application.yml
│
├── react/                       # 前端应用
│   ├── src/
│   │   ├── App.tsx                     # 应用根组件
│   │   ├── routes/                     # 路由配置 + 守卫
│   │   │   ├── index.tsx               # 路由表
│   │   │   └── guards/                 # require-auth / require-guest
│   │   ├── layouts/                    # 布局（public-layout / app-shell，含消息角标）
│   │   ├── pages/                      # 页面组件
│   │   │   ├── index.tsx               # 落地页（仅首屏）
│   │   │   ├── login.tsx / register.tsx / forgot-password.tsx
│   │   │   ├── feed.tsx / feed-detail.tsx / notifications.tsx
│   │   │   ├── wardrobe.tsx            # 我的衣橱（透明底衣物卡）
│   │   │   ├── outfit.tsx              # AI 搭配 / 穿搭点评
│   │   │   ├── studio.tsx              # 杂志穿搭画布工作台（三栏）
│   │   │   ├── profile.tsx / user-profile.tsx / my-posts.tsx
│   │   │   ├── redeem-admin-invite.tsx # 管理员邀请码兑换（C 端）
│   │   │   ├── change-password.tsx     # 修改密码
│   │   │   └── follows.tsx / wishlist.tsx
│   │   ├── components/
│   │   │   ├── wardrobe/               # 衣物抽屉、新增/编辑、flatlay-studio（画布）
│   │   │   ├── auth/                   # 登录/注册表单、法务弹窗 legal-modal
│   │   │   ├── feed/                   # 瀑布流卡片、发布弹窗、图片轮播
│   │   │   ├── profile/                # 个人资料、身材数据卡、菜单
│   │   │   ├── studio/ai-image-generator.tsx # AI 生图弹窗
│   │   │   ├── report-dialog.tsx       # C 端举报弹窗
│   │   │   └── bottom-tab.tsx / camera-fab.tsx / toast.tsx
│   │   ├── sections/                   # 首屏与 Feed 的页面区块（频道/搜索/分页）
│   │   ├── store/                      # Zustand（auth / cache / feed / feed-like / notification）
│   │   ├── hooks/                      # 自定义 Hooks（feed 分页、搭配、资料）
│   │   ├── api/                        # 接口封装（含 notification）
│   │   ├── lib/                        # http 客户端、format、background-removal（抠图/代理/色卡）
│   │   └── styles/globals.css
│   ├── .env.example                    # VITE_API_BASE / VITE_ADMIN_URL
│   └── vite.config.ts                  # /api → 127.0.0.1:3100 开发代理
│
├── admin/                       # 管理后台（独立 React 应用，独立部署）
│   ├── src/
│   │   ├── main.tsx / App.tsx          # 独立入口：只挂后台路由
│   │   ├── routes/                     # 登录页 + 后台页（守卫：本地会话必须是 admin）
│   │   ├── layouts/admin-layout.tsx    # 侧栏导航（邀请码入口按超管身份显隐）
│   │   ├── pages/                      # 登录 / 概览 / 用户 / 内容 / 评论 / 举报 / 日志 / 设置 / 邀请码
│   │   ├── api/                        # admin / auth（后台专用 API 封装）
│   │   ├── lib/http.ts                 # 独立 HTTP 客户端（401 刷新 → 回后台登录页）
│   │   └── store/auth.ts               # 独立登录态（fabrix-admin-auth，与用户端互不影响）
│   ├── .env.example                    # VITE_API_BASE
│   └── package.json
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

登录页采用**双 Tab**：虚拟验证码登录 / 账号密码登录，并提供账号密码注册与手机号找回密码。

| 方式 | 流程 |
|------|------|
| **虚拟验证码登录** | 前端生成 6 位随机码并展示 → 上报 `POST /users/otp/virtual`（`type=login`，服务端缓存到 Redis，不发送真实短信）→ 提交 `POST /users` 校验登录 |
| **账号密码登录** | `POST /users/login/password`，密码使用 **scrypt** 加盐哈希校验；账号栏也接受已绑定手机号 |
| **注册** | `POST /users/register`，创建账号（account + passwordHash），可选绑定手机号；须勾选同意《用户服务协议》《隐私政策》，受注册开关控制 |
| **找回密码** | `POST /users/otp/virtual`（`type=reset`）→ `POST /users/password/reset`，校验手机号 + 验证码后重置密码 |

> 说明：演示环境默认走虚拟验证码（不依赖真实短信）；如需接入真实短信网关，可在 `UsersService` 的验证码发送处扩展。验证码按用途（登录 / 重置）分键存储，登录码不能拿去重置密码。

- **双 Token**：Access Token（短期）+ Refresh Token（长期），前端 401 自动静默续签
- **Token 载荷加密**：JWT payload 使用 AES 加密
- **Redis 黑名单**：支持即时吊销已发放的 Token
- **密码变更即踢线**：修改密码与找回密码都会递增 Redis 中的 refresh 版本号，旧会话立即无法续签
- **账号状态与注册开关**：登录 / 续签 / 鉴权均回查 `users.is_active`，冻结账号（`false`）立即失效；注册与手机号首次登录受 `system_settings.registration_enabled` 控制（缺省为开放）。管理员角色不受冻结限制，避免误封后无人能进后台。
- **登录/注册页法务弹窗**：注册前可查看《用户服务协议》与《隐私政策》（`components/auth/legal-modal.tsx`），覆盖 AI 生成内容与身材/定位数据的用途说明。

### 3.1.1 管理后台

后台是**独立的 React 应用**（`admin/` 目录，默认 `http://127.0.0.1:5174`），单独构建、单独部署，与 C 端完全分离：

| 模块 | 路由 | 能力 |
|------|------|------|
| 概览 | `/` | 用户数、帖子数、评论数、待处理举报数 |
| 用户管理 | `/users` | 账号 / 昵称 / 手机号搜索，冻结 / 解冻，设为 / 降为管理员（不能操作自己）；超管可额外授予 / 撤销超级管理员 |
| 内容审核 | `/posts` | 帖子列表（含已隐藏 / 已删除），下架、恢复展示、删除、查看评论 |
| 评论管理 | `/comments` | 评论搜索、删除 / 恢复，删除后 C 端评论数同步回退 |
| 举报处理 | `/reports` | 按状态筛选；通过时可直接下架 / 删除被举报内容，驳回只改状态 |
| 邀请码管理 | `/invites` | **仅超级管理员可见**：生成一次性邀请码（1 / 7 / 30 天，明文只显示一次）、查看使用状态、作废未使用的 |
| 操作日志 | `/logs` | 后台敏感操作的审计查询（按操作 / 操作人 / 目标 ID 搜索） |
| 系统设置 | `/settings` | 注册开关、站点名称、站点简介；每次保存写审计 |

权限模型（生产环境建议始终保留至少一个超级管理员）：

```
超级管理员 (is_super_admin=true) ── 签发邀请码 / 直接授予管理员 / 撤销超管 / 其余全部后台能力
        │
        ▼
管理员 (role=admin) ── 用户冻结、内容审核、评论、举报处理；不能授予管理员，不能管理邀请码
        │
        ▼
普通用户 ── 拿到邀请码后到「我的 → 我有管理员邀请码」兑换，即成为管理员
```

权限与审计：

- **角色校验**：`@RequireRole("admin")` 注解，可标注在类或方法上；校验时**以数据库 `users.role` 为准**，改角色立即生效，不依赖 token 里的旧值。`@RequireRole(superAdmin = true)` 额外要求 `users.is_super_admin`
- **邀请码**：`admin_invites` 表只存 SHA-256 摘要，一次性使用，带过期时间，可作废；兑换走条件更新，并发下只有一个请求能成功
- **冻结即时生效**：冻结时递增 Redis 中的 refresh 版本号，旧 refresh token 立即无法续签
- **操作审计**：冻结 / 改角色 / 授予或撤销超管 / 签发或作废邀请码 / 兑换邀请码 / 内容处置 / 举报处理都会写 `admin_logs`（动作、对象、前后值、IP、UA）
- **初始化管理员**：见 `spring/db/admin-init.sql`。首次部署先注册账号，再执行 `UPDATE users SET role='admin'::user_role, is_super_admin=true`；之后新增管理员一律走邀请码，无需再手改数据库
- **内容处置**均为软删（`hidden` / `is_deleted`），可在后台列表里恢复，不做物理删除。C 端下架后详情接口立即返回 404。

> 说明：`@RequireRole` 隐含登录要求，无需再叠加 `@AuthRequired`；角色变更无需重新登录，后台以 `/api/v1/admin/me` 的返回为准。

**前后台分离**：后台是独立应用（`admin/`），会话存在独立的 `fabrix-admin-auth` 键中，与用户端 `fabrix-auth` 互不影响——同一账号可以同时在两端登录，两端各自退出也不影响对方。用户端「我的」页的管理后台入口通过 `VITE_ADMIN_URL` 打开后台（新窗口），不携带前台会话。

用户端举报入口：帖子详情、用户主页都有「举报」按钮（`src/components/report-dialog.tsx`），提交到 `POST /api/v1/users/{targetId}/report`（`targetType` = `feed` / `comment` / `user`），写入 `reports` 表由后台「举报处理」跟进。


### 3.2 AI 智能衣橱

```
拍照/上传 ──→ 自动去背景 ──→ AI Vision 识别 ──→ 自动填充：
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

新增衣物时：上传 → 自动抠图（可关闭）→ 上传 OSS → **自动触发 AI 识图并回填分类/标题/标签/向量**，省掉手动点击。衣橱网格采用方图卡展示透明底衣物（`image` 字段可在编辑抽屉里被替换为抠图结果）。

### 3.2.1 衣物智能抠图

前端在浏览器内完成，不额外调用后端抠图接口（`src/lib/background-removal.ts`）：

| 策略 | 说明 | 适用 |
|------|------|------|
| **AI 语义抠图** | `@imgly/background-removal`（ISNet fp16，WebAssembly 本地推理），首次需下载模型权重，带 45 秒超时保护 | 杂乱背景的随手拍 |
| **快速去纯色底** | 纯 Canvas 实现：自适应阈值 + 边缘梯度 BFS + 羽化，毫秒级 | 纯色 / 棚拍 / 浅色背景 |
| **自动降级** | AI 模型下载受阻或推理异常时，无缝切到快速去底并提示 | 国内弱网环境 |

- 抠图结果会自动裁掉四周透明边距并保留 4% 呼吸留白，让卡片与画布上的比例更紧致
- 可对已上传图片「重新抠图」或「恢复原始照片」；批量在画布内「一键全部去底」
- 因 Canvas 读取 OSS 图片会因跨域污染，前端统一走 **`GET /api/v1/upload/proxy?url=...` 同源代理**；后端只允许受信图床域名（OSS Bucket / `OSS_PUBLIC_BASE_URL` / 常见 CDN 后缀），并拒绝内网与回环地址以防 SSRF，限制 15MB 与 `image/*` 类型

### 3.3 AI 智能搭配

- **今日搭配**：结合衣橱单品 + 当日天气 + 近期日程 + **用户身材画像**，生成一套「今日穿搭」方案，附搭配理由
- **换一套**：强制重新生成（绕过当日 Redis 缓存）
- **效果图生成**：以搭配单品为提示词，调用 AI 生图渲染穿搭效果图；「立体叠穿平铺」模板会要求外套微敞嵌入内搭、鞋履成双 3/4 俯拍
- **搭配收藏**：收藏满意的搭配方案（可带杂志画布导出的封面图），形成个人搭配集，支持删除
- **缓存一致性**：衣橱增删改、日程增删改、身材数据变更都会清除当日搭配缓存，避免沿用旧结果

#### 身材画像

个人中心录入身高 / 体重 / 胸围 / 腰围 / 臀围后，后端 `AiPrompts.describeBodyProfile` 会把它转换成可被大模型直接利用的描述：

- **BMI 档位**：偏纤瘦（建议叠穿增加层次）/ 匀称 / 偏丰满（优选垂坠利落、纵向拉长版型）
- **体型判定**：沙漏型 / 梨型 / 倒三角型 / 苹果型 / 直筒 H 型，并附对应版型建议
- 同一套推导在前端 `body-data-card.tsx` 里同步展示，用户保存时即可看到 AI 将如何理解自己的体型

#### 穿搭点评

两个入口共用一套评分口径，保证同一套衣服不会因为入口不同而拿到不同分数：

| 入口 | 输入 | 点评重点 |
|------|------|---------|
| **自己搭** | 从衣橱里挑 2–8 件单品 | 配色是否协调、风格是否统一、层次与比例、场合适配 |
| **今日实拍** | 一张当天实际穿着的全身照 | 上身效果、版型是否合身、身材比例、层次感 |

两个入口都会把上面的身材画像一并传给模型，让「合身度」判断有依据，而不是只看图片。

输出结构化的点评结果：`score`（0–100）、一句话总评、亮点 2–3 条、可改进处 2–3 条、适合场合、一条可执行建议。

**评分口径的两个工程处理**（详见 [7.3](#73-可靠性)）：

- **结构性缺陷用确定性规则压分**：全是同类单品 → 上限 30；缺下装 → 上限 60；缺鞋 → 上限 72。这类问题能从数据直接算出来，不必依赖模型判断。
- **「今日实拍」先校验照片**：单件衣物平铺、只有局部、看不清搭配关系时直接给 20–35 分并说明原因，避免把一张商品图当成一身搭配来评。

### 3.3.1 杂志穿搭画布

独立页面 `/studio`（底部 Tab「画布」），是**三栏创作工作台**：左侧衣橱素材库、中间 3:4 杂志画布、右侧属性调节与 AI 重绘。也可以从「搭配」页的今日推荐 / 自选组合 / 收藏搭配一键带入画布。

| 能力 | 说明 |
|------|------|
| **3 套主题** | 极简白底 / 暖纸杂志 / 暗调画报，决定背景、描边、标题色与色卡 |
| **3 种智能排版** | 错落平铺 / 叠穿平铺（外套 + 内搭时自动优先）/ 极简网格，按品类自动分配位置与层次 |
| **2D 精细调节** | 拖拽、缩放、旋转、图层上移 / 下移、水平镜像翻转；鞋履默认「成双错落」；四边裁切做叠穿露边 |
| **画布内抠图** | 单件重抠、一键全部去底，直接在画布上生成透明底 |
| **AI 立体叠穿重绘** | 调 `POST /api/v1/ai/generate-image`（模板 `outfit-flatlay-3d`），按「外套 → 上装 → 连衣裙 → 下装 → 鞋」优先取最多 4 张参考图，渲染杂志大片；可随时与 2D 拼贴切换对比 |
| **高清导出** | Canvas 合成 **1080×1440 PNG**：下载到本地 / 存为搭配封面 / 一键带画报发布到时尚社区 |
| **自动配色卡** | 从画布图片中提取 4–5 个主色，作为版面下方的色卡 |

> 立体叠穿模板对生成结果做了明确的构图约束（外套微敞嵌入内搭、鞋履必须完整一双、背景按主题指定），减少模型自行发挥导致的平铺失真。

### 3.4 时尚社交 Feed

- **瀑布流 Feed**：响应式列数，真正的分页加载（页面随滚动追加）+ Redis 浏览量缓存（SET 去重 + 增量同步）
- **频道筛选**：推荐 / 潮流 / 极简 / 街头 / 通勤，后端按标题、描述、话题标签做正则匹配
- **关键词搜索**：输入框 300ms 防抖，支持直接搜 `#话题`；点击卡片上的 `#话题` 标签会把它填入搜索框
- **互动体系**：点赞 / 收藏 / 评论（含回复）/ 关注，收藏数与点赞一样做乐观更新并回滚失败
- **内容发布**：多图上传（最多 9 张）+ AI 标题/描述润色 + **AI 生图** + 快捷话题（潮流 / 极简 / 街头 / 通勤 / 日常OOTD / 约会穿搭）
- **隐私控制**：帖子隐藏 / 删除，仅作者可见隐藏内容

### 3.5 AI 能力

| 能力 | 说明 | 实现 |
|------|------|------|
| **AI 识图** | 上传服装照片，自动识别名称/分类/色调/风格向量/搭配建议 | 多模态视觉理解 |
| **文案润色** | 帖子标题/描述等多场景润色 | SSE 流式输出，场景化 Prompt |
| **AI 生图** | 9 个预制模板（街拍 / 极简 / 立体叠穿平铺 / 商品棚拍 / 场景 / 艺术 / 自由创作）+ 自由提示词 | 智谱 CogView（`/images/generations`），生成后转存 OSS |
| **AI 搭配** | 结合衣橱 + 天气 + 日程 + 身材画像生成穿搭方案 | 结构化 JSON 输出 + Redis 缓存（按 Asia/Shanghai 日期） |
| **AI 点评** | 对用户自选的组合或当天实拍给出打分与修改建议 | 结构化 JSON 输出 + 规则压分 + 身材画像 |

#### 多供应商按序降级

对话能力采用**双供应商**设计，均走 OpenAI 兼容协议：

| 优先级 | 供应商 | 文本模型 | 视觉模型 |
|--------|--------|---------|---------|
| 1 | SenseAudio（公司自研） | `glm-5.3` | `sensenova-6.8-flash` |
| 2 | 智谱 BigModel（兜底） | `glm-4-flash` | `glm-4v` |

- 前一家遇到鉴权失败、余额不足、限流、**30 秒超时**或**空响应**时，自动切到下一家，并记录结构化日志（不打印密钥）
- 带图请求只会尝试配置了视觉模型的供应商，避免拿纯文本模型发图导致参数错误
- 流式接口只在建立连接阶段降级——开始输出后不再切换，避免把两家的内容拼在一起
- 两组配置任一为空即跳过该供应商，因此**只配一组也能正常运行**
- `AI_COMPANY_DISABLE_THINKING=true` 会在请求体里关闭思考过程：新 SenseAudio 网关默认输出 reasoning，小 `max_tokens` 下正文会被吃光

生图能力独立走智谱 CogView（`cogview-3-flash`），不参与上述降级。

### 3.6 个人中心

- 个人资料查看 / 编辑，身材数据卡（编辑后即时推算 BMI 档位与体型，并提示 AI 会如何推荐）
- 我的帖子（可隐藏/删除）、我的搭配、关注与粉丝、收藏列表
- 消息通知入口（带未读角标）、修改密码、管理员邀请码兑换 / 管理后台入口

### 3.7 日程与天气

- **近期日程**：今日及未来日程的新增 / 编辑 / 删除（日期按**本地时区**计算，避免跨天偏移）；任何增删改都会失效当日 AI 搭配缓存
- **天气**：基于高德地图（AMap）及浏览器/IP 定位获取实时天气，作为 AI 搭配的上下文
- **IP 兜底定位**：浏览器定位不可用时调用高德 `v3/ip`（老版接口，Web 服务默认开通），取 `adcode` 结果缓存 24 小时；返回空数组视为未定位

### 3.8 消息通知

目前实际触发的通知类型为点赞、评论 / 回复、关注、关注的人发新帖；枚举里另预留了 `system` / `message` 供后续扩展。

| 能力 | 说明 |
|------|------|
| 未读角标 | 侧栏、顶部铃铛、底部 Tab、个人中心菜单均显示未读数（`99+` 截断） |
| 刷新节奏 | 切页 / 窗口聚焦 / 每 60 秒轮询；10 秒内重复请求直接复用结果 |
| 筛选 | 全部 / 未读 / 点赞 / 评论 / 关注 / 关注动态 |
| 操作 | 单条标记已读、全部已读、删除单条；分页加载更多 |
| 缓存 | 未读数缓存到 Redis（5 分钟），每次写入 / 已读后失效 |

---

## 4. 数据模型

系统以 **PostgreSQL** 为主库、**Redis** 为缓存，通过 Spring Data JPA 访问数据，Schema 由 `spring/db/schema.sql` 管理。

### 核心实体关系

```
users ─────────┬────── feed_items ──┬── feed_likes
  │            │                    ├── feed_collects
  │ follows    │                    └── feed_comments ── feed_comment_likes
  │            │
  │            ├────── wardrobe_items ──── outfits（搭配收藏，可带封面图）
  │            │
  │            ├────── schedules
  │            │
  │            ├────── notifications（互动提醒）
  │            │
  │            ├────── reports（举报人为 user，被举报对象为多态 target_type + target_id）
  │            │
  │            └────── admin_invites / admin_logs（管理员体系）
  │
  └────────────（系统设置 / 工作室作者）──────────────────────────
```

`reports` 的目标是多态引用（`target_type` = `feed` / `comment` / `user` / `product` / `studio` + `target_id`），不做外键，因此后台处置时按类型分别落到 `feed_items` / `feed_comments` / `users`。

### 用户模型

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | UUID | 主键 |
| `phone` | VARCHAR(20) | 手机号（可空；唯一，用于验证码登录与找回密码） |
| `account` | VARCHAR(50) | 账号（唯一，账号密码登录用） |
| `password_hash` | VARCHAR(255) | 密码哈希（scrypt `salt:hash`） |
| `nickname` | VARCHAR(50) | 昵称 |
| `role` | user_role | `user` / `studio` / `admin` |
| `is_super_admin` | BOOLEAN | 超级管理员标记（可签发邀请码、授予管理员） |
| `is_active` | BOOLEAN | 冻结标记，`false` 即时失效 |
| `height/weight` | REAL | 身高(cm) / 体重(kg) |
| `bust/waist/hip` | REAL | 胸围 / 腰围 / 臀围(cm) |

身体数据用于 AI 搭配、点评与体型推导的个性化维度。

主要数据表：`users`、`wardrobe_items`、`outfits`、`feed_items`、`feed_likes`、`feed_collects`、`feed_comments`、`schedules`、`notifications`、`reports`、`admin_logs`、`admin_invites`、`system_settings`、`studios`。

> `spring/db/schema.sql` 是从运行库导出的**完整 29 张表**（含电商 / 工作室等未启用表与全部枚举、外键、索引），空库可直接执行；已有库升级管理员体系用 `admin-invite.sql`（幂等），清样例种子用户用 `clean-seed-users.sql`。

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
cd spring

# 2. 初始化数据库（全新环境执行一次即可）
psql -U postgres -c "CREATE DATABASE fabrix"
psql -U postgres -d fabrix -f db/schema.sql   # 建全部表（29 张，含枚举/外键/索引）
psql -U postgres -d fabrix -f db/admin-init.sql # 初始化注册开关；注册超级管理员后按注释提升
# 已有库升级管理员体系：psql -U postgres -d fabrix -f db/admin-invite.sql
# 可选：psql -U postgres -d fabrix -f db/settings-seed.sql（站点名称/简介默认值）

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

用户端和后台是两个独立应用，分目录、分端口、分别构建部署。

**用户端（react/）**

```bash
cd react
cp .env.example .env        # VITE_API_BASE（默认 /api）；VITE_ADMIN_URL 指向后台地址
pnpm install
pnpm dev                    # http://localhost:5173（/api 已代理到 127.0.0.1:3100）
```

**管理后台（admin/）**

```bash
cd admin
cp .env.example .env        # VITE_API_BASE（默认 /api）
# 本地开发时后台默认值 /api 没有对应代理，需改成 http://127.0.0.1:3100/api，或自行加 Vite 代理
pnpm install
pnpm dev                    # http://localhost:5174
```

两者构建方式相同：`pnpm build` 输出各自的 `dist/`，可以部署到不同域名 / 端口（建议后台只允许内网或 VPN 访问）。后台首次登录用超级管理员账号；管理员账号的创建见 [3.1.1 管理后台](#311-管理后台)。

#### 生产部署提示

- 两端 `.env.example` 默认把 `VITE_API_BASE` 设为 **`/api`**：生产环境由 nginx 在同域把 `/api` 反代到后端 `3100` 端口，前端不需要知道后端地址，也避免跨域
- 本地开发若要直连后端而不是走 Vite 代理，把 `VITE_API_BASE` 改成 `http://127.0.0.1:3100/api`
- `VITE_ADMIN_URL` 是用户端「我的 → 管理后台」入口打开的地址，需按实际后台部署地址填写（`.env.example` 里是示例生产地址）
- 用户端 `vite.config.ts` 已内置 `/api → http://127.0.0.1:3100` 开发代理，`pnpm dev` 开箱即用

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
| `AMAP_KEY` | ❌ | 高德地图 API Key（天气与 IP 兜底定位） |
| `AI_COMPANY_API_BASE` / `AI_COMPANY_API_KEY` / `AI_COMPANY_MODEL` / `AI_COMPANY_VISION_MODEL` | ❌ | 公司自研模型（SenseAudio），优先级最高；`VISION_MODEL` 留空则视觉任务跳过该供应商 |
| `AI_COMPANY_DISABLE_THINKING` | ❌ | 设为 `true` 时关闭上游思考过程（新网关默认输出 reasoning 会吃光正文） |
| `AI_API_BASE` / `AI_API_KEY` / `AI_MODEL` / `AI_VISION_MODEL` | ❌ | 自有模型（智谱），作为兜底；视觉模型必须支持图片输入（如 `glm-4v`） |
| `AI_IMAGE_API_BASE` / `AI_IMAGE_API_KEY` / `AI_IMAGE_MODEL` | ❌ | 生图 AI（智谱 CogView，如 `cogview-3-flash`）；留空时回退到 `AI_API_*` |
| `OSS_REGION` / `OSS_BUCKET` / `OSS_ACCESS_KEY_ID` / `OSS_ACCESS_KEY_SECRET` | ❌ | 阿里云 OSS（图片上传；同源图片代理也按它校验信任域） |
| `OSS_PUBLIC_BASE_URL` / `OSS_DIR` / `OSS_OBJECT_ACL` | ❌ | OSS 可选：自定义域名 / 目录前缀 / 对象 ACL |
| `SMS_*` | ❌ | 真实短信网关（默认用虚拟验证码，可不配） |

> **阿里云 OSS 提示**：若 Bucket 开启了「阻止公共访问」，需先在控制台关闭；本项目默认给每个上传对象打 `x-oss-object-acl: public-read`，Bucket 可保持私有。前端画布与抠图读取图片走 `/api/v1/upload/proxy`，因此即使 OSS 没配 CORS 也能正常取像素。

</details>

---

## 6. API 设计

所有 API 挂载于 `/api/v1` 前缀下，采用 RESTful 风格。

| 路由前缀 | 模块 | 认证 |
|----------|------|------|
| `/users` | 注册 / 登录（验证码 / 密码）/ 找回密码 / 资料 / 关注 | 部分 |
| `/users/{id}/report` | 举报帖子 / 评论 / 用户（后台「举报处理」跟进） | ✅ |
| `/wardrobe` | 衣橱 CRUD / AI 识图 / AI 搭配 / 点评 / 搭配收藏 | ✅ |
| `/feed` | Feed（频道 / 关键词）/ 点赞 / 收藏 / 评论 / 日程 / 天气 | 部分 |
| `/notifications` | 未读数 / 列表 / 已读 / 删除 | ✅ |
| `/ai` | AI 文案润色（SSE）/ 生图模板与生成 | ✅ |
| `/upload` | 图片上传（`/image` ✅）；同源图片代理（`/proxy` 公开） | 部分 |
| `/admin` | 后台管理（用户 / 内容 / 评论 / 举报 / 邀请码 / 日志 / 设置） | 管理员 |
| `/settings` | `GET /public` 公开设置（注册开关 / 站点名称 / 简介） | 公开 |

> 登出为 `POST /users/me/logout`；鉴权由 `@AuthRequired` / `@OptionalAuth` / `@RequireRole` 注解驱动，未标注的接口按「公开」或「可选」处理。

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
- **账号状态校验**：鉴权 / 续签 / 登录均回查 `users.is_active`，冻结账号即时失效（管理员豁免）
- **角色鉴权**：`@RequireRole` 以数据库角色为准，`/api/v1/admin/**` 仅管理员可访问
- **操作审计**：后台的冻结、改角色、内容处置、举报处理都写入 `admin_logs`（前后值 / IP / UA）
- **虚拟验证码**：前端生成、服务端 Redis 缓存校验，避免演示环境依赖真实短信；按「登录 / 重置」分键存储，互不可用
- **图片代理防 SSRF**：`/upload/proxy` 只放行受信图床域名（OSS / 自定义 CDN / 常见存储域后缀），拒绝内网、回环与链路本地地址，限制 15MB 与 `image/*`
- **法务与知情同意**：注册前须勾选同意《用户服务协议》《隐私政策》，文档明确列出身材数据与定位的用途

### 7.2 性能优化

- **Redis 缓存**：AI 搭配方案（当日缓存）、浏览量计数、通知未读数
- **缓存键按 Asia/Shanghai 日期计算**：避免服务器跑 UTC 时凌晨 0–8 点跨天串用当日搭配
- **缓存自动失效**：衣橱增删改 / 日程增删改 / 身材数据变更即清除当日搭配缓存，前端同时失效 `feed:wardrobeOutfit`
- **浏览量异步计数**：Redis SET 去重 + 增量批量同步 DB
- **浏览器端抠图**：WASM 本地推理，图片不上传抠图服务；快速去底纯 Canvas 毫秒级完成
- **前端 Code-splitting**：页面 `lazy()` 懒加载，首屏仅加载必要代码；Feed 分页 12 条/页、搜索 300ms 防抖

### 7.3 可靠性

- **多供应商降级**：文本 / 视觉请求按「公司自研 → 自有账号」顺序尝试，鉴权失败、余额不足、限流、30 秒超时或空响应都会触发切换
- **AI 降级**：搭配生成 AI 失败时，兜底取衣橱前若干件并给出通用理由
- **抠图降级**：AI 抠图模型 45 秒超时或加载失败时自动切本地快速去底；快速去底对白底白衣做收紧容差与防穿透保护，避免误删浅色衣物
- **评分可解释**：点评分数由「模型判断 + 规则上限」共同决定——成不成套属于能从数据算出的硬伤（全是同类单品、缺下装、缺鞋），用确定性规则封顶，模型只负责配色、层次这类需要审美的部分；模型自报的评分档位记录在 `close` 字段中，便于排查「分数总是同一个值」一类问题
- **图床解耦**：AI 生图先下载再转存 OSS，返回永久 URL（避免第三方临时链接过期）
- **前端异步竞态防护**：上传 / 抠图 / AI 识图用递增序号丢弃过期回调，快速换图不会串结果

### 7.4 前端状态设计

采用 **Zustand + persist** 的轻量级状态管理：

| Store | 用途 | 持久化 |
|-------|------|--------|
| `auth` | 认证状态（Token + User） | ✅ localStorage |
| `cache` | 通用请求缓存（天气/日程/搭配等，支持按前缀失效） | ❌ |
| `feed` | Feed UI 状态（频道 Tab / 关键词） | ❌ |
| `feed-like` | 点赞状态乐观更新 | ❌ |
| `notification` | 未读通知数（60 秒轮询 + 10 秒去重） | ❌ |

---

## 8. 项目范围

本项目定位为**聚焦的核心体验版**，只保留一条完整主线：

> **AI 智能衣橱 + AI 智能搭配 + 杂志穿搭画布 + 时尚社区 Feed + 消息通知 + 个人中心/登录**

为保证聚焦与可维护性，以下模块**不在本版本范围内**（如需可后续扩展）：

- 电商商城（商品浏览 / 购物车 / 下单 / 支付 / 订单）
- 工作室后台（Studio B 端）——**管理后台已上线并独立部署**（用户 / 内容 / 评论 / 举报 / 邀请码 / 操作日志 / 系统设置）
- 定制订单（Custom Order）与风格报告
- 私信 / 多端实时推送——**站内通知已上线**（点赞 / 评论 / 关注 / 新帖提醒，顶栏角标轮询刷新）；WebSocket 实时推送与私信待实现
- 公告管理——举报处理与操作日志已上线（含用户端提交入口与操作审计）；公告管理待实现
- 秒杀/闪购

---

## 9. 许可证

本项目基于 [MIT License](LICENSE) 开源。

---

<div align="center">

**衣见倾心智能穿搭平台** — _让每一件衣物，遇见对的人_

</div>

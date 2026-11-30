# 衣见倾心 — Spring Boot 后端

衣见倾心智能穿搭平台 V1.0 的后端服务。Node (Hono) 版已退役，本工程是唯一后端。

## 技术栈

| 分类 | 技术 |
|------|------|
| 运行时 | Java 17 |
| 框架 | Spring Boot 3.2.5（Web + Validation + JPA） |
| 数据库 | PostgreSQL（`db/schema.sql` 建表） |
| 缓存 | Redis（缓存 / 验证码 / 浏览量） |
| 认证 | 双 Token（Access + Refresh）+ AES 加密载荷（BouncyCastle scrypt 派生密钥，与前端约定一致） |
| AI | SenseAudio（优先）/ 智谱 BigModel（兜底），SSE 流式润色 + 生图 |
| 对象存储 | 阿里云 OSS（V1 HMAC-SHA1 签名直传） |
| 天气 | 高德地图 AMap |

## 模块

- `controller/` — 认证/用户、衣橱（AI 识图/搭配/点评）、Feed 社区、日程、AI 润色/生图、上传
- `service/` — 业务逻辑层
- `entity/ + repository/` — JPA 数据层（jsonb 列映射为 String）
- `ai/` — AI 客户端（多供应商 failover）、提示词模板
- `db/schema.sql` — 全量建表脚本（空库执行即可初始化）

## 部署

```bash
# 1. 依赖：Java 17 + Maven、PostgreSQL 15+、Redis 7+

# 2. 建库并初始化表结构
psql -U postgres -c "CREATE DATABASE fabrix"
psql -U postgres -d fabrix -f db/schema.sql

# 3. 配置环境变量
cp .env.example .env   # 编辑：PG/Redis 连接、JWT 密钥、AI Key、OSS、高德 Key

# 4. 启动（开发）
mvn spring-boot:run
# 服务地址：http://localhost:3100/api/v1

# 生产
mvn -q package -DskipTests
java -jar target/*.jar
```

## 注意事项

- `.env` 通过 `spring.config.import: optional:file:.env[.properties]` 加载，变量是 Spring property 而非环境变量 —— Java 代码用 `@Value("${KEY:}")` 读取，`System.getenv()` 取不到。
- `desc` 是 PostgreSQL 保留字，实体映射用 `` @Column(name = "`desc`") ``。
- 枚举列（`role`/`status`/notification type）在 JPA 实体上标 `insertable=false, updatable=false`，原生 SQL 写入时用 `?::类型名` 强转。

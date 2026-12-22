# Fullstack Starter

基于 Next.js 16、Ant Design、Hono、PostgreSQL、Prisma 7 和 Better Auth 的管理后台模板。Admin 通过同源 `/api` 代理访问独立 API 服务，内置用户、角色、权限、审计日志和系统设置。

## 快速开始

需要 Node.js 24 LTS、pnpm 11 和 PostgreSQL 17。以下命令使用仓库自带的 Docker Compose 启动本地数据库；也可以使用已有 PostgreSQL，并相应修改 `.env` 中的连接地址。

```sh
cp .env.example .env
# 将 .env 中用于签名的 BETTER_AUTH_SECRET 改为至少 32 个字符的随机密钥
pnpm install
docker compose up -d postgres
pnpm db:generate
pnpm db:migrate
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='your-unique-password-at-least-6-chars' pnpm db:seed
pnpm dev
```

打开 `http://localhost:3000`，使用 Seed 时设置的 `ADMIN_EMAIL` 和 `ADMIN_PASSWORD` 登录。登录密码至少 6 个字符；`BETTER_AUTH_SECRET` 是服务端签名密钥，至少 32 个字符，两者不是同一个配置。没有默认管理员密码。首次创建后不要在日常 Shell 或部署配置中保留 `ADMIN_PASSWORD`；重复执行 Seed 只补齐角色和权限，不会重置现有管理员密码。

本地数据库默认映射到宿主机 `localhost:5432`。如果端口被占用，可修改 `.env` 中的 `POSTGRES_PORT`，并同步修改 `DATABASE_URL` 和 `DIRECT_URL`。如果 `pnpm db:migrate` 报 `P1010`，请核对连接地址、账号和密码。

| 地址 | 用途 |
| --- | --- |
| `http://localhost:3000` | 管理后台 |
| `http://localhost:3001/api/v1/health` | API 健康检查 |

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 同时启动 Admin 和 API |
| `pnpm --filter @starter/admin dev` | 只启动 Admin |
| `pnpm --filter @starter/api dev` | 只启动 API |
| `pnpm typecheck` | 生成 Prisma Client 并检查 DB、API、Admin 类型 |
| `pnpm build` | 生成 Prisma Client 并构建 API、Admin |
| `pnpm lint` | 运行 ESLint |
| `pnpm test` | 运行请求客户端与 OpenAPI 测试；配置测试数据库后同时运行 API 集成测试 |
| `pnpm db:generate` | 生成 Prisma Client |
| `pnpm db:migrate` | 开发环境创建并应用 Prisma 迁移 |
| `pnpm db:seed` | 初始化角色、权限及可选管理员 |

API 启动时会校验数据库连接地址、服务端签名密钥 `BETTER_AUTH_SECRET`（至少 32 个字符）、`BETTER_AUTH_URL`、`TRUSTED_ORIGINS` 以及端口、Session 和限流等数值配置。开发环境的认证地址和可信来源默认是 `http://localhost:3000`；生产环境必须显式设置，且可信来源须包含认证地址的来源。生产环境不可使用 `.env.example` 中的示例密钥。`RESEND_API_KEY` 和 `EMAIL_FROM` 必须同时配置；生产环境均未配置时，API 会提示密码重置邮件不可用。

当前模板使用一份基线迁移 `20261210000000_baseline` 初始化空数据库，内容与当前 Prisma Schema 一致。修改 Schema 后使用 `pnpm db:migrate` 创建新的增量迁移，并检查、提交生成的 SQL；基线迁移一旦被其他环境应用，就不要再修改。生产环境只运行 `prisma migrate deploy`，不要在启动时自动重置数据库。

如果本地数据库已经应用过旧版的多份迁移，不要直接切换到新基线并对已有数据执行重置。开发数据库可备份需要的数据后重建；已有部署环境应保留原迁移历史，按增量迁移升级。

## 项目结构

```text
apps/admin       Next.js 管理后台，Ant Design 页面与同源 API 代理
apps/api         Hono API，认证、权限与业务接口
packages/db      Prisma Schema、迁移和 Seed
packages/auth    Better Auth 配置
packages/rbac    角色和权限校验
packages/audit   业务操作审计
packages/logger  Pino 请求日志与脱敏
packages/ui      共享 Ant Design 控件
packages/*       验证器、共享类型、API 客户端和配置
```

业务接口使用 `/api/v1` 前缀。普通成功响应为 `{ success: true, data, message }`，错误响应为 `{ success: false, data: null, message, code }`；Better Auth 的 `/api/v1/auth/*` 沿用其原生格式。浏览器请求 Admin 的 `/api`，由 Admin 转发到 API；容器内通过 `API_INTERNAL_URL` 指向 API 服务。

## 认证与权限

- Better Auth 使用 HttpOnly Cookie 保存 Session。支持用户名或邮箱加密码登录；公开注册默认关闭。用户由有 `user:create` 权限的管理员创建。
- 登录页提供忘记密码流程；用户可通过邮箱设置新密码。管理员也可在用户列表中发送密码设置链接。生产环境配置 `RESEND_API_KEY` 与 `EMAIL_FROM` 启用 Resend 邮件发送；本地未配置时重置链接会输出到 API 日志。重置链接默认 1 小时失效，完成重置后会退出该账号的现有会话。更换邮件服务时替换 `packages/auth/src/index.ts` 中的邮件发送适配器。
- 登录每 IP 每分钟默认最多 5 次，密码重置申请每分钟默认最多 3 次；限制存入 PostgreSQL，适用于多 API 实例。Session 默认 8 小时过期、每小时续期。可通过 `.env` 中的 `LOGIN_RATE_LIMIT_PER_MINUTE`、`PASSWORD_RESET_RATE_LIMIT_PER_MINUTE`、`SESSION_EXPIRES_IN_SECONDS` 和 `SESSION_UPDATE_AGE_SECONDS` 调整。
- 权限使用 `module:action`，例如 `user:update`。Seed 初始化 `super_admin`、`admin`、`editor`、`viewer` 四种角色；Editor 和 Viewer 默认不绑定业务权限，可按具体产品配置。
- API 在受保护请求中校验 Session、用户禁用状态和权限；角色权限按请求查询数据库。前端权限控制菜单和按钮显示，API 负责最终授权。
- `super_admin` 的权限绕过由 API 根据数据库角色判断。只有 Super Admin 可以分配 Super Admin 角色。

## 日志与审计

Pino 将请求日志写到 stdout，生产环境使用 JSON。API 可设置 `LOG_PRETTY=true` 输出便于本地阅读的格式；Admin 代理使用 JSON logger。日志包含请求上下文，并对密码、令牌、Cookie 和授权头脱敏，默认不记录请求体。

关键业务操作写入 `AuditLog`；审计查询需要 `audit:read` 权限，没有修改或删除接口。新增业务模块时，应在数据变更的事务中记录审计。

## 测试与 CI

GitHub Actions 在每次 Push 和 Pull Request 中运行 lint、类型检查、测试与构建，并在独立 PostgreSQL 服务中验证登录、权限拒绝、最后一位 Super Admin 保护和审计。CI 使用一次性测试数据库；本地未设置 `TEST_DATABASE_URL`、`ADMIN_EMAIL` 和 `ADMIN_PASSWORD` 时，数据库集成测试会跳过，其余测试照常运行。不要将生产或开发数据库配置为 `TEST_DATABASE_URL`。

## 新增业务模块

在 `packages/db/prisma/schema.prisma` 定义模型并创建迁移；在 `packages/validators` 添加 Zod 入参与返回数据契约；在 Seed 中添加 `module:action` 权限；在 `apps/api` 添加受认证和权限保护的接口、OpenAPI 字段定义及审计；最后在 `apps/admin/src/app` 添加独立页面和菜单权限。列表页可复用 `ResourceTable`，分页返回 `{ items, total, page, size }`。业务逻辑放在 API，Admin 通过 `/api/v1` 调用。模板不预置具体业务模块。

## 部署

复制 `.env.example`，设置生产数据库密码和连接地址、随机的 `BETTER_AUTH_SECRET`、对外 Admin 地址 `BETTER_AUTH_URL` 与 `TRUSTED_ORIGINS`。反向代理只需暴露 Admin；生产环境使用 HTTPS，并备份 PostgreSQL 数据卷。

```sh
docker compose build
docker compose up -d postgres
docker compose run --rm api pnpm --filter @starter/db exec prisma migrate deploy
docker compose run --rm -e ADMIN_EMAIL=admin@example.com -e ADMIN_PASSWORD='one-time-unique-password' api pnpm db:seed
docker compose up -d
```

Seed 管理员变量只需在首次创建管理员时传入。Compose 构建、部署和登录全链路需在目标环境实际验收；本仓库当前已完成 Admin 类型检查与生产构建。

原始需求和实施范围见 [init.md](init.md)。

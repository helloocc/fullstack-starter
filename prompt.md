# Full-stack Starter v1.0

> 原始需求记录。后续已决定将此仓库用作纯后台模板，因此下文 Project 示例模块及其相关验收项不再适用；当前使用说明以 [README](README.md) 为准。

你是一名资深全栈工程师。请帮我从零搭建一个可复用的全栈后台管理系统模板。

## 一、项目目标

搭建一个通用的 Monorepo 项目，包含：

- Web 管理后台
- 独立 API 服务
- PostgreSQL 数据库
- 用户认证
- RBAC 权限管理
- 统一日志
- 操作审计

后续可以基于此模板快速开发 ERP、SaaS、项目管理系统、企业管理系统等业务。

**开发原则：**
- 保持架构简单，不要过度设计。
- 优先选择成熟、稳定、轻量的技术。
- 各模块保持适当独立，方便后续扩展。
- 不引入当前不必要的基础设施。
- 代码结构清晰，避免过度抽象。
- 第一版以可运行、可部署、可扩展为目标。

## 二、技术栈

| 模块 | 技术 |
|---|---|
| Monorepo | pnpm workspace |
| Admin | Next.js App Router |
| UI | shadcn/ui + Tailwind CSS |
| API | Hono |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | Better Auth |
| Authorization | 自研 RBAC |
| Validation | Zod |
| API 文档 | OpenAPI |
| Logger | Pino |
| Request Context | AsyncLocalStorage |
| Package Manager | pnpm |
| Deployment | Docker Compose |

使用当前项目环境兼容的稳定版本。开始前检查各框架版本及配置要求，尤其注意 Prisma 当前版本的配置方式，不要直接使用过时配置。

## 三、Monorepo 目录结构

```text
project/
├── apps/
│   ├── admin/                 # Next.js 管理后台
│   └── api/                   # Hono API 服务
│
├── packages/
│   ├── db/                    # Prisma、数据库连接、Seed
│   ├── auth/                  # Better Auth 配置
│   ├── rbac/                  # RBAC 权限管理
│   ├── logger/                # 统一日志
│   ├── audit/                 # 操作审计
│   ├── shared/                # 公共类型和工具
│   ├── validators/            # Zod Schema
│   ├── api-client/            # API 请求客户端
│   ├── ui/                    # 公共 UI 组件
│   └── config/                # 公共配置
│
├── docker-compose.yml
├── pnpm-workspace.yaml
├── package.json
├── .env.example
└── README.md
```

## 四、用户认证

使用 Better Auth 实现：

- 用户注册（可按业务需要关闭）
- 用户登录、退出
- Session 管理
- 密码修改
- 用户状态管理
- 当前登录用户信息获取

要求：

1. 使用 HttpOnly Cookie 管理 Session。
2. 禁用用户不能登录或继续访问受保护接口。
3. 初始管理员通过 Seed 或安全初始化命令创建。
4. 不允许在前端硬编码管理员身份。
5. Admin 和 API 需要使用一致的认证配置。
6. 正确处理 Cookie、CORS、credentials 和 CSRF。
7. 优先考虑 Admin 与 API 同站点部署，通过反向代理实现同源访问。
8. Better Auth 管理 User、Session、Account、Verification 等认证模型，不要重复定义用户体系。

## 五、RBAC 权限系统

采用经典 RBAC 模型：

```text
User
  └── UserRole
        └── Role
              └── RolePermission
                    └── Permission
```

数据库模型：

- User
- Role
- Permission
- UserRole
- RolePermission

User 使用 Better Auth 的用户模型，通过扩展字段和关联关系接入 RBAC。

权限命名采用：

```text
user:read
user:create
user:update
user:delete

role:read
role:create
role:update
role:delete

project:read
project:create
project:update
project:delete
```

初始化默认角色：

- Super Admin：超级管理员
- Admin：管理员
- Editor：编辑者
- Viewer：只读用户

实现：

- 用户角色分配
- 角色管理
- 权限管理
- 角色权限配置
- API 权限校验中间件
- 前端权限 Hook
- 前端菜单权限控制
- 页面和按钮权限控制

API 提供：

```ts
requireAuth()
requirePermission("user:read")
requireRole("admin")
```

注意：

- 后端 API 必须进行权限校验。
- 前端权限只负责 UI 展示，不作为安全边界。
- Super Admin 的权限绕过必须由服务端可信身份判断。
- 权限变更后应及时生效，不要长期缓存旧权限。

## 六、API 服务

使用 Hono，统一采用 REST API。

API 路径：

```text
/api/v1/auth
/api/v1/users
/api/v1/roles
/api/v1/permissions
/api/v1/audit-logs
/api/v1/system
/api/v1/projects
```

采用简单清晰的分层：

```text
Controller → Service → Database
```

要求：

- 统一响应格式
- 统一错误处理
- Zod 参数校验
- 分页查询
- 统一 HTTP 状态码
- OpenAPI 文档
- API 版本管理

统一响应格式：

```json
{
  "success": true,
  "data": {},
  "message": "success"
}
```

错误响应：

```json
{
  "success": false,
  "data": null,
  "message": "error message",
  "code": "ERROR_CODE"
}
```

## 七、统一日志

使用 Pino 实现统一日志系统。

提供：

```ts
logger.info()
logger.warn()
logger.error()
logger.debug()
```

要求：

1. Admin 和 API 都使用统一 Logger 包。
2. 日志输出到 stdout/stderr。
3. 开发环境支持可读格式，生产环境使用 JSON。
4. 使用 AsyncLocalStorage 管理请求上下文。
5. 每个 API 请求生成 requestId。
6. 日志自动关联 requestId、userId。
7. 记录请求方法、路径、状态码、耗时。
8. 支持错误堆栈记录。
9. 对密码、Token、Cookie 等敏感信息进行脱敏。
10. 不默认记录完整请求 Body 或敏感个人信息。

日志格式示例：

```json
{
  "level": "info",
  "time": "2026-12-09T10:00:00.000Z",
  "service": "api",
  "requestId": "req_xxx",
  "userId": "user_xxx",
  "message": "request completed",
  "method": "GET",
  "path": "/api/v1/users",
  "statusCode": 200,
  "duration": 35
}
```

## 八、操作审计

使用独立的 Audit 模块。

创建 AuditLog 数据表：

- id
- userId
- action
- module
- resource
- resourceId
- description
- requestId
- ip
- userAgent
- createdAt

记录以下关键操作：

- 用户登录、退出
- 用户创建、修改、删除
- 角色创建、修改、删除
- 权限调整
- 系统配置修改
- 业务数据新增、修改、删除

要求：

1. 提供统一的审计记录方法。
2. 业务操作和重要审计记录尽可能在同一数据库事务中完成。
3. 审计日志只允许授权人员查询。
4. 普通用户不能修改或删除审计记录。
5. 注意过滤敏感数据。

日志和审计必须分开：

- Logger：记录系统运行情况。
- Audit：记录用户业务操作。

## 九、Admin 管理后台

使用 Next.js App Router + shadcn/ui。

整体设计：

- 简洁、现代化的企业后台风格。
- 左侧 Sidebar。
- 顶部 Header。
- 面包屑导航。
- 主内容区域。
- 支持响应式布局。
- 支持浅色和深色主题。

实现以下页面：

### 1. 登录

- 用户名或邮箱登录
- 密码登录
- 登录状态管理

### 2. Dashboard

展示：

- 用户总数
- 项目总数
- 最近操作记录
- 基础统计信息

### 3. 用户管理

- 用户列表
- 搜索、筛选、分页
- 创建用户
- 编辑用户
- 禁用、启用用户
- 删除用户
- 分配角色

### 4. 角色管理

- 角色列表
- 创建角色
- 编辑角色
- 删除角色
- 配置角色权限

### 5. 权限管理

- 权限列表
- 按模块分组展示
- 权限名称、编码、描述
- 初始化系统权限

### 6. 操作日志

- 日志列表
- 按用户筛选
- 按模块筛选
- 按操作类型筛选
- 按时间范围筛选
- 查看操作详情

### 7. 系统设置

- 系统名称
- 系统 Logo
- 基础系统配置

### 8. 个人中心

- 个人信息
- 修改密码
- 当前角色和权限

要求：

- 所有管理页面使用统一布局和组件风格。
- 列表页面使用统一的 Table、Pagination、Search、Filter 组件。
- 表单使用 React Hook Form + Zod。
- 根据权限控制菜单、页面和操作按钮。
- 所有数据通过 API 获取，不直接从 Admin 操作数据库。

## 十、示例业务模块 Project

开发一个简单的 Project 模块，用于验证模板的业务扩展方式。

Project 字段：

- id
- name
- description
- status
- createdBy
- createdAt
- updatedAt

实现：

- Project 数据库模型
- Project API
- Project Service
- Project 管理页面
- 新增、编辑、删除、查询
- 分页和搜索
- RBAC 权限控制
- Logger 日志记录
- Audit 审计记录

权限：

```text
project:read
project:create
project:update
project:delete
```

Project 模块只作为示例业务，不需要设计复杂的业务逻辑。

## 十一、数据库

使用 PostgreSQL + Prisma。

要求：

- 统一数据库连接实例。
- 使用 Prisma Migration 管理结构变更。
- 提供 Seed 初始化数据。
- 提供默认权限和角色。
- 提供安全的初始管理员创建方式。
- 区分开发、生产环境数据库配置。
- 正确配置数据库连接池。
- 运行时连接和 Migration 连接按实际部署环境合理区分。
- 避免在多个模块重复创建 PrismaClient。
- 不允许在启动时自动重置数据库。

特别注意：不要在开发或部署脚本中使用可能清空现有数据的命令。

## 十二、Docker 部署

提供 Docker Compose：

- PostgreSQL
- Admin
- API

要求：

- PostgreSQL 数据持久化。
- Admin 和 API 使用独立服务。
- 配置健康检查。
- 通过环境变量配置。
- 提供 `.env.example`。
- 支持本地开发和生产部署。
- 不强制依赖 Redis。
- 不强制引入 Nginx 容器。

## 十三、文档

提供必要文档：

```text
README.md
docs/
├── architecture.md
├── development.md
├── deployment.md
├── authentication.md
├── rbac.md
├── logging.md
└── module-development.md
```

文档重点说明：

- 如何启动项目
- 如何配置环境变量
- 如何初始化数据库
- 如何创建管理员
- 如何配置 RBAC
- 如何新增业务模块
- 如何部署项目

## 十四、开发约束

请严格遵守：

1. 不要过度设计，不引入微服务架构。
2. 不引入 Redis、消息队列、ELK、Loki 等非必要组件。
3. 不搭建 Vitest、Playwright 等测试体系。
4. 不需要 CI/CD 自动化测试。
5. 不引入多租户、复杂数据权限、工作流引擎。
6. 不要把业务逻辑放在前端。
7. 不要让 Admin 直接访问数据库。
8. 不要重复实现 Better Auth 已经提供的功能。
9. 不要为了抽象而抽象。
10. 优先保证代码易读、易维护、易扩展。
11. 不覆盖或删除项目中已有的有效代码。
12. 不重置或清空现有数据库。

## 十五、执行步骤

请按以下顺序实施：

**Phase 1：工程初始化**
- 初始化 pnpm workspace。
- 创建 Admin、API 和 packages。
- 配置 TypeScript、ESLint、Prettier。

**Phase 2：数据库和认证**
- 配置 PostgreSQL 和 Prisma。
- 配置 Better Auth。
- 创建数据库模型。
- 实现登录、退出、Session。
- 实现 Seed。

**Phase 3：RBAC**
- 实现角色、权限、用户关联。
- 实现 API 权限中间件。
- 实现前端权限控制。

**Phase 4：Logger 和 Audit**
- 实现统一 Logger。
- 实现 Request Context。
- 实现 API 请求日志。
- 实现操作审计。

**Phase 5：Admin**
- 完成后台布局。
- 完成用户、角色、权限管理。
- 完成操作日志、系统设置、个人中心。
- 完成 Dashboard。

**Phase 6：Project 示例模块**
- 完成数据库模型。
- 完成 API。
- 完成前端页面。
- 接入 RBAC、Logger、Audit。

**Phase 7：部署和文档**
- 完成 Docker Compose。
- 完成环境变量配置。
- 完成 README 和开发文档。
- 检查构建、类型和基础运行情况。

## 十六、最终交付要求

最终项目必须满足：

1. 能通过 pnpm 安装依赖。
2. 能正常启动 Admin 和 API。
3. 能连接 PostgreSQL。
4. 能初始化管理员、角色和权限。
5. 能正常登录和退出。
6. 未登录用户无法访问受保护 API。
7. 无权限用户无法执行对应操作。
8. 可以正常管理用户和角色。
9. 可以查看操作审计日志。
10. Project CRUD 完整可用。
11. 统一日志能够正常输出。
12. Docker Compose 可以启动项目。

开始前先检查当前工作目录和已有文件，不要直接覆盖现有项目。

请按照 Phase 顺序逐步实施。每个阶段完成后，检查实际运行结果，再进入下一阶段。遇到技术方案不兼容时，优先采用当前依赖版本支持的官方实现，不要通过临时 hack 掩盖问题。

**注意：这是一个长期复用的基础模板，第一版重点是简单、稳定、可复用，而不是功能越多越好。**

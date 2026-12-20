# Afora PostgreSQL 数据模型与清洗记录

## 产品术语及层级

前端首页使用 `My Groups`、`Create Group` 和 `Join Group`，Group 页面使用 `Teams`，Team 页面使用 `Team Overview`、`Team Roadmap` 和 `Team Charter`。新的 PostgreSQL 命名与此一致。

| 旧 Firebase 名称              | 新 PostgreSQL 名称     | 产品含义                                                   |
| ----------------------------- | ---------------------- | ---------------------------------------------------------- |
| `organizations`               | `groups`               | 一个独立的客户或协作单位，例如 Company 或 Hackathon 组委会 |
| `projects`                    | `teams`                | Group 下实际开展工作的团队                                 |
| `users/{id}/orgs`             | `group_memberships`    | 用户在 Group 中的身份、权限和分组前资料                    |
| `users/{id}/projs` 等成员镜像 | `team_assignments`     | Group Membership 在一个或多个 Team 中的分配关系            |
| `orgId` / `projId`            | `group_id` / `team_id` | 新业务外键                                                 |

旧 Firebase 路径及 `legacy_project_id`、`legacy_document_id` 等溯源字段保留原始含义，用于迁移核对。

## Membership 模型

`group_memberships` 是用户加入某个 Group 时的唯一身份记录，每组的 `group_id + user_id` 具有唯一约束，并分配独立 Membership UUID。Group 角色和 onboarding 数据均存于该记录。

`team_assignments` 只记录实际团队参与关系，通过 `membership_id` 引用上述身份记录。每条分配记录的存在即代表参与 Team，所有已分配成员具有相同的 Team 成员身份。管理权限由 `group_memberships.role` 唯一决定，Group 管理员可以管理所属 Group 下的 Team。两个复合外键确保 Membership 与 Team 归属同一 Group，主键确保同一 Membership 在同一 Team 只分配一次。这支持 Group 管理员在多个 Team 中工作及成员跨 Team 参与。

加入 Group 时可以暂时待分组。`group_membership_status` 视图从实际分配行实时计算 `pending_assignment` 或 `assigned` 及所属 Team 数。`group_participants` 只包含至少参与一个 Team 的成员。`team_memberships` 是只读查询视图，从分配关系取出对应的 Group Membership、用户 ID 及 `group_role`。减少重复存储后，分配、退出或转组会自动反映在这些视图上。

当前清洗后的 26 条 Group Membership 中，16 条角色为 `admin`、10 条为 `member`。18 条处于待分组状态，8 条已有 Team 分配，其中 3 条同时关联多个 Team，共 12 条 Team Assignment。旧数据中 9 条普通成员参与记录和 3 条 `adminsAsUsers` 参与记录已统一导入。1 条仅用于旧 Team 管理权限的记录已归档，对应用户仍是 Group 管理员。13 个 Group 暂时还没有 Team，原前端的创建 Group、邀请人员及 Smart Matching 流程继续可用。

## 数据依据

本次设计基于 2026 年 12 月 19 日导出的 Firestore 默认数据库及 Firebase Storage 配置对应的 bucket。原始备份包含 295 条存在的文档、16 个保留子集合的缺失父文档，以及 22 个文件。清洗程序校验两个备份的关联哈希与每个文件的 SHA-256。

所有原始文档都保存在 `migration.source_documents`，每条记录带有清洗处置状态。原始 Storage 文件仍保存在备份目录，`afora.storage_objects` 提供原始 bucket、对象路径、generation、哈希及本地路径的映射。

## 清洗结果

| 问题                                  |                 数量 | 处理结果                                                           |
| ------------------------------------- | -------------------: | ------------------------------------------------------------------ |
| 缺少邮箱字段的邮箱型用户文档          |                   16 | 从文档 ID 恢复并标准化邮箱                                         |
| 组织成员数组引用缺少用户文档          |                    1 | 创建仅有邮箱的 `reference_only` 用户，等待真实登录或资料补齐       |
| 无邮箱的旧 Clerk 文档                 |                    2 | 保留原始身份和偏好，标记 `unlinked_legacy`                         |
| 指向已缺失组织的用户成员关系          |                   24 | 归档至迁移记录，其中 17 条包含旧角色或数组角色                     |
| 缺失的项目成员镜像                    |                    5 | 依据项目文档构建成员关系                                           |
| 指向缺失或不再匹配项目的镜像          |                    4 | 归档                                                               |
| 实际参与 Team 的 Group 管理员         |                    3 | 转为普通 Team 分配，Group 角色保留                                 |
| 仅拥有旧 Team 管理权限的 Group 管理员 |                    1 | 归档旧 Team 角色，Group 管理员身份保留                             |
| 缺失的阶段和其任务                    | 16 个阶段、71 条任务 | 使用原始路径恢复阶段占位行，保留全部任务，通过活动视图隔离历史阶段 |
| 完成任务的进度和完成状态冲突          |                    1 | 完成状态与完成时间均存在，将进度调整为 100                         |
| 任务重复排序值                        |     5 条位置发生调整 | 按原顺序、创建时间和文档路径稳定排序                               |
| 同时存在两个任务重新分配字段          |                    7 | 字段值一致，合并为 `can_be_reassigned`                             |
| 旧积分记录                            |                   18 | 保存历史快照，其中 14 条的项目已缺失                               |
| 相对通知时间                          |                    4 | 使用 Firestore 文档创建时间                                        |
| 序列化的评论时间                      |                    1 | 还原为 `timestamptz`                                               |
| 缺失项目的团队分析 JSON               |                    9 | 保存分析内容、项目 ID、历史记录及用户匹配证据                      |
| 缺失任务的附件及无引用背景图          |                2 + 6 | 保留文件及其对象映射，进入迁移审计                                 |
| 旧 Recovery Code 哈希                 |                   13 | 迁入 `auth_recovery_codes`，保留旧哈希算法及未知签发时间           |

清洗后的 32 个用户包含 31 条原始用户文档和 1 条仅有成员引用的用户。15 个 Group 包含 4 个现存 Team。

98 条任务全部保留。12 个现存阶段包含 27 条活动任务，16 个缺失阶段下的 71 条任务作为历史数据可追溯。

## 关系模型

```mermaid
erDiagram
    USERS ||--o{ AUTH_IDENTITIES : has
    USERS ||--o| USER_CONTACTS : has
    USERS ||--o| USER_ONBOARDING : has
    GROUPS ||--o{ GROUP_MEMBERSHIPS : has
    USERS ||--o{ GROUP_MEMBERSHIPS : joins
    GROUPS ||--o{ TEAMS : owns
    TEAMS ||--o{ TEAM_ASSIGNMENTS : has
    GROUP_MEMBERSHIPS ||--o{ TEAM_ASSIGNMENTS : assigned
    TEAMS ||--o{ STAGES : contains
    STAGES ||--o{ TASKS : contains
    USERS o|--o{ TASKS : assigned
    TASKS ||--o{ TASK_COMMENTS : has
    TASKS ||--o{ TASK_SUBMISSIONS : has
    TASKS ||--o{ TASK_ATTACHMENTS : has
    STORAGE_OBJECTS ||--o| TASK_ATTACHMENTS : stores
    TEAMS ||--o{ TEAM_ANALYSES : has
    STORAGE_OBJECTS o|--o| TEAM_ANALYSES : stores
    USERS ||--o{ NOTIFICATIONS : receives
```

### 身份及权限

- 使用 UUID 主键。原始文档路径单独保留，重复运行清洗时生成相同 UUID。
- 登录身份以 `auth_identities(provider, provider_subject)` 唯一定位。邮箱用于联系和旧数据匹配。Google 登录资料应经过验证后才建立身份关联，旧 Clerk ID 与新 Google Subject 分开保存。
- Recovery Code 使用独立的 `auth_recovery_codes` 表保存哈希、哈希方案及签发、使用、撤销时间。登录页可兑换单次恢复码，通过 NextAuth 为原账号创建会话。迁入的 `legacy_sha256` 恢复码还需原账号邮箱，每个账号每 15 分钟最多尝试 5 次。已登录用户可在设置中生成新码，替换原来的码。
- 设置页的 `allow_matching`、`allow_task_assignment`、`allow_group_evaluation` 分别持久化。旧 Firestore 未保存后两个开关，按现有前端初始值 `true` 补齐。
- `group_memberships.role` 是唯一的权限来源，支持 `admin` 和 `member`。同一 Group 内的 Team 管理权限来自 Group 管理员身份。`team_assignments` 的存在表示任务、协作及 AI 分析参与资格。`ProjectPage`、`ChangeRoleDialog`、成员管理等界面读取 Group 角色。Group 管理员可以管理 Team，只有实际分配到 Team 的成员才参与任务及 AI 分析。

### Team、任务及统计

- 任务状态与完成进度受约束，数据库视图实时计算阶段任务统计，避免计数重复维护。
- 修改任务标题、描述、截止日期或积分时保留原完成进度。旧任务编辑页面已停止每次保存时传入固定进度 0。阶段及任务排序的修改应使用事务处理位置交换。
- `active_stages` 和 `active_tasks` 过滤缺失父阶段下的历史任务。已恢复的阶段只持有 Team ID 与原始阶段路径，标题、顺序和创建时间保持未知。
- 截止日期使用 PostgreSQL `date`，保留原数据的日期精度。实际事件时间使用 `timestamptz`。
- 旧积分的部分字段缺失，旧业务的完成事件同时调用了两项累加操作。18 条历史积分保存在 `migration.legacy_scores`，任何依据历史快照计算累计积分的业务决策都可重新审计。
- `team_leaderboard` 按活动任务的当前状态计算积分、已完成数、当前已分配数、平均完成小时数及连续完成天数。连续天数以 UTC 日期计算，最近完成日为今天或昨天时保留当前连续记录。
- 分配任务的应用操作需在同一事务验证 Team 参与资格、任务状态及更新时间。历史任务保留原始分配者，即使该用户当前已经退出 Team。
- 应用当前保留 Delete 的直接删除体验。Group、Team、Stage 和 Task 的依赖数据在 PostgreSQL 事务中处理，迁移历史与原始 Storage 对象保留。最终是否引入软删除等待产品讨论。

### 文件及非结构化数据

附件、组织背景、用户头像以及团队分析通过 Storage 对象 ID 关联，实际文件迁移后可填写 `destination_bucket` 和 `destination_key`。新上传文件直接记录目标 bucket 与对象路径。旧附件只有任务 ID 路径，上传者身份保持未知。

AI 分析结果、团队可用时间结构、任务日志详情使用 `jsonb`，以便保留可变的业务内容。旧问卷自由文本保留在 `legacy_responses`，已存在的结构化技能与行业标签使用 `text[]`。完整的旧源数据记录仍存于访问受限的迁移 Schema 中。

## 前端与业务逻辑核对

| 前端功能                                | PostgreSQL 模型                                                       |
| --------------------------------------- | --------------------------------------------------------------------- |
| Google 登录、个人资料、头像             | `users`、`auth_identities`、`storage_objects`                         |
| 初次使用、联系方式、恢复码、AI 参与设置 | `user_onboarding`、`user_contacts`、`auth_recovery_codes`、`users`    |
| Group 邀请、管理员权限、成员匹配        | `group_memberships`、`group_membership_status`                        |
| 创建 Team、转组、多 Team 参与           | `teams`、`team_assignments`、`team_memberships`                       |
| Team Charter、AI 兼容性分析             | `teams.charter_answers`、`team_analyses`、`team_compatibility_scores` |
| Roadmap、任务池、锁定阶段、截止日期     | `stages`、`tasks`、`stage_progress`                                   |
| 任务完成、积分、排行榜                  | `tasks`、`team_leaderboard`                                           |
| 公开及私有评论、任务提交与附件          | `task_comments`、`task_submissions`、`task_attachments`               |
| 通知、任务自动回收执行记录              | `notifications`、`job_runs`                                           |

## 应用架构与数据访问

Afora 使用 Next.js 全栈应用。身份认证、业务权限、业务服务、数据访问和前端通信分别承担独立职责。

```mermaid
flowchart TD
    UI[Client Components / TanStack Query]
    SSR[Server Components / SSR Prefetch]
    GET[GET Route Handlers]
    ACT[Server Actions]
    SVC[Business Services]
    AUTH[Authentication / Authorization]
    DAL[Data Access Layer]
    DB[(Drizzle / Neon PostgreSQL)]
    STORE[Neon Object Storage]
    UI --> GET --> SVC
    UI --> ACT --> SVC
    SSR --> SVC
    SVC --> AUTH
    AUTH --> DAL
    SVC --> DAL --> DB
    SVC --> STORE
```

| 模块              | 入口                                                                      | 职责                                                                                     |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Authentication    | `lib/auth.ts`                                                             | Google OAuth、JWT Session、用户身份                                                      |
| Authorization     | `lib/server/authorization.ts`                                             | 认证用户、Group Role、Team Assignment 和资源权限。每个请求独立解析，并复用本次请求的身份 |
| Business Services | `lib/server/services/`                                                    | Group、Team、Task、用户、统计、文件、通知、AI 等业务操作                                 |
| Data Access Layer | `lib/server/data/`、`lib/neon/db.ts`                                      | Drizzle 查询、DTO 映射、事务、并发条件更新及数据库连接                                   |
| Server Actions    | `actions/`                                                                | 写入与用户触发的 AI 操作。将参数传递给相应 Service                                       |
| Query API         | `app/api/workspace/[...path]/route.ts`                                    | 明确允许的 GET 资源接口，私有响应与业务权限检查                                          |
| Server Rendering  | `lib/server/workspace-hydration.tsx` 及页面                               | 直接调用 Service 预加载数据，并把 TanStack Query 缓存传给前端                            |
| Client Queries    | `lib/client-queries.ts`、`hooks/useWorkspaceQuery.ts`                     | GET 请求、类型化响应、按登录账户隔离缓存、轮询、请求去重                                 |
| Client Mutations  | `lib/client-actions.ts`                                                   | 调用 Server Action，成功后使查询缓存失效                                                 |
| Storage           | `lib/neon/storage.ts`、`lib/neon/files.ts`、`app/api/files/[id]/route.ts` | 私有文件签名、上传下载、对象元数据，通过独立权限检查访问                                 |

Server Components 用于工作区以及 Group、Team、Stage、Task、Leaderboard、My Tasks、Settings 页面首次加载。客户端使用 TanStack Query，每 15 秒在可见页面更新，并在窗口重新获得焦点或网络恢复时重新验证数据。Home 卡片直接使用 Group 列表中的信息，Team 卡片使用批量查询的任务统计，无需逐一加载各 Team 的任务列表。写入成功后使工作区查询缓存失效。

主要读取 API 示例，所有请求都使用当前用户的会话。

| GET 路径                                           | 返回数据                    |
| -------------------------------------------------- | --------------------------- |
| `/api/workspace/me/groups`                         | 当前用户的 Group 及成员关系 |
| `/api/workspace/groups/{id}/teams`                 | 可访问 Team 及聚合任务统计  |
| `/api/workspace/teams/{id}/stages`                 | Roadmap 阶段和完成统计      |
| `/api/workspace/teams/{id}/stages/{stageId}/tasks` | 当前阶段任务                |
| `/api/workspace/teams/{id}/leaderboard`            | 排行榜                      |
| `/api/workspace/me/tasks?q=...`                    | 当前用户的任务及搜索结果    |

业务响应使用普通 TypeScript 对象，日期是 `YYYY-MM-DD`，事件时间是 ISO 8601 字符串。实体采用 PostgreSQL UUID。已有 `/org`、`/proj` 路由和部分旧字段（例如 `orgId`、`projId`、`completion_percentage`）仍作为兼容字段，`groupId`、`teamId`、`progress` 等新字段来自相同的数据库记录。旧 Group、Team、Stage、Task 路径可通过迁移时保存的文档 ID 映射访问。

AI 调用在服务端验证 Team 权限，直接读取已保存的 Team Charter 和参与者问卷，按三项参与设置过滤数据。原始 AI 输入问卷不经过客户端读取接口。生成任务仍由用户预览确认后再写入，团队兼容性报告由 Service 直接持久化。

Neon Storage 文件通过权限检查后签发短期地址，迁移文件保持原对象路径，新上传文件在原相应路径前缀下使用唯一文件名。定时任务需要部署环境配置 `CRON_SECRET`。

线上切换应用版本前需要确认旧应用在备份后的数据增量，并配置正确的数据库、Storage、Google OAuth 和定时任务环境变量。

## 本地生成及导入

```bash
python3 scripts/prepare-postgres.py \
  firebase-dumps/afora-c43eb-2026-12-19T07-07-48-725Z
```

生成目录 `postgres-cleaned-v4` 中的 `schema.sql` 保存与数据配套的 Schema，`normalized-data.json` 包含清洗后数据，`audit-report.json` 记录清洗统计，`load.sql` 是一次性导入脚本。目录和文件含有私有业务数据，已被项目的 Git、部署及格式化规则忽略。之前的版本目录保存各自的数据及对应 Schema。可以指定 `--output` 生成另一个副本。

## Drizzle ORM 及 Neon 迁移

`drizzle-schema.ts` 和 `drizzle-relations.ts` 是应用使用的类型化表、视图和关联定义。`database/postgres/migrations/0000_initial_afora.sql` 是与 Schema 一致的初始 Drizzle 迁移。`lib/neon/db.ts` 的 `getNeonDb()` 返回 Drizzle 数据库实例，`getNeonPool()` 支持底层连接池访问。后续通过 `db:generate` 生成 Schema 变更，并使用 `db:migrate` 应用迁移。

运行一次完整的 Firebase → Neon 迁移时使用以下命令。脚本使用 Drizzle 执行初始数据库迁移，导入前检验目标状态及本地备份哈希。22 个文件沿用原 Firebase 对象路径上传到 Neon 的 `uploads` bucket，逐一下载核对 SHA-256，并把目标 bucket 与路径写入 `storage_objects`。数据导入使用事务，并检查原始记录及行数一致性。相同的已完成迁移可以安全复查。

```bash
npm run neon:migrate -- firebase-dumps/afora-c43eb-2026-12-19T07-07-48-725Z/postgres-cleaned-v4
```

实际云端切换前需要更新备份至切换时刻，并明确应用角色对 `afora` 表的权限。`migration` Schema 包含原始个人资料及历史记录，应用账号应仅访问日常业务所需的表和视图。

本次验证使用本机临时 PostgreSQL 14 实例，通过 Drizzle 执行初始迁移、全量导入及重复运行检查，并验证 Group 角色继承、独立参与开关和 Recovery Code 保存。导入结果位于 `postgres-cleaned-v4/postgres-validation.json`，实际 Neon 迁移结果记录于同目录下的 `neon-migration-report.json`。

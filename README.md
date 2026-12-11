# <img src="frontend/app/icon.svg" width="30" align="top" /> RepoBride

**AI 研发协作与代码库智能分析平台** · *AI-Powered Engineering Workspace*

RepoBride 是一个面向真实 GitHub 仓库的 AI 研发工作台。它把 Issue、Pull Request、CI、代码、项目文档与团队知识组织成可追溯的 Agent 上下文，通过原生工具调用与多 Agent 工作流完成代码理解、研发分析和知识检索。

项目强调三件事：**仓库边界**、**可追溯证据**、**真实执行过程**。所有工具调用、检索结果、工作流任务和人工确认都来自实际后端事件，不以伪造状态代替。

---

## 为什么需要 RepoBride

研发协作中的上下文通常散落在多个地方：Issue 里有需求与讨论，PR 里有代码与风险，CI 里有失败日志，文档里有架构约定，团队成员脑中有长期经验。传统搜索只能返回片段，通用聊天模型又缺少仓库边界与可追溯证据。

RepoBride 的做法是：

- **以仓库为边界**：会话、知识库、记忆、向量检索均按 Repository 隔离。
- **以证据为先**：RAG 返回候选证据与引用，实时状态与当前代码仍回到权威数据源核验。
- **以 Agent 执行过程为产品界面**：真实工具调用、Skill 激活、工作流任务与人工确认都可见、可展开、可追溯。
- **安全默认**：外部写操作先生成草稿，必须人工确认后才执行并写入审计记录。

---

## 核心功能

| 模块 | 能力 |
| --- | --- |
| Agent 工作台 | 会话创建/切换/删除、SSE 流式回答、Markdown 与代码复制、工具调用摘要、Skill 激活、MCP 结果、记忆与上下文诊断、停止生成、用户反馈、推荐问题 |
| 多 Agent 工作流 | 计划模式、Planner 任务图、专用 Agent 执行、Observer 交叉检查、Synthesis 结论、运行指标与持久化记录 |
| 仓库接入 | GitHub / GitHub-compatible 真实同步；本地 Git 仓库接入；Issue、PR、Workflow Run 与代码索引；定时同步与 Webhook |
| Issue 分析 | 分类、优先级、复杂度、负责人建议、重复候选、证据链、checklist、行动项与草稿 |
| PR 审查 | 文件变更、真实 diff、合入建议、风险点、阻塞项、Review checklist、测试建议 |
| CI 排障 | Workflow Run、失败 Job、原始日志、根因判断、可能原因、排查与修复步骤 |
| 项目知识与 RAG | 知识库、文档上传/解析/分段、Embedding 配置、召回测试、检索流水线、Answer Gate、带引用问答 |
| 代码知识图谱 | symbol、代码关系、相关片段、PR 分支快照 |
| 记忆与上下文 | 统一记忆搜索、召回记录、待确认知识审核、项目记忆、索引健康状态 |
| Skills 与 MCP | Skill Registry、SKILL.md 指令契约、工具白名单、stdio MCP 握手与 tools/list |
| Eval 评测 | 固定评测集、真实 ChatAgent 运行、RAGAS 指标、硬门禁、逐题诊断、重评分与回归对比 |
| 操作草稿 | 外部写操作草稿、风险级别、人工确认/取消、审计时间线 |
| 团队协作 | 多仓库 Workspace、跨仓库周报、单仓库研发周报 |

RepoBride **不会**伪造未接入的平台或数据：GitLab / Gitee 同步尚未实现；当 LLM、Embedding 或 Judge 模型未配置时，界面会明确显示降级、无证据或未评测状态。

---

## 技术栈

- **前端**：Next.js 15（App Router）、React 19、TypeScript、Tailwind CSS、TanStack Query、Lucide React、React Markdown
- **后端**：Python、FastAPI、Pydantic、SQLAlchemy、PostgreSQL / pgvector、Milvus、httpx、LangChain / LangGraph
- **Agent**：原生 Tool Calling、ChatAgent、Planner / 专用 Agent / Observer / Synthesis、Skill Runtime、stdio MCP
- **基础设施**：Docker Compose（PostgreSQL、etcd、MinIO、Milvus）

---

## 系统架构

```mermaid
flowchart TD
    UI["RepoBride · Next.js 工作台"] --> API["FastAPI 后端"]
    API --> DB["PostgreSQL / pgvector"]
    API --> Milvus["Milvus 向量库"]
    API --> GitHub["GitHub REST API"]
    API --> LLM["OpenAI-compatible LLM"]
    API --> Agent["ChatAgent（原生工具调用）"]
    Agent --> Workflow["多 Agent 工作流"]
    Workflow --> Planner["Planner"]
    Workflow --> Specialists["Issue / PR / CI / Report Agent"]
    Workflow --> Observer["Observer"]
    Workflow --> Synthesis["Synthesis"]
    Agent --> Workspace["工作区代码工具"]
    Agent --> Memory["记忆 / RAG / MCP"]
    Agent --> Skills["Skill Registry"]
```

### Agent 执行链

```mermaid
sequenceDiagram
    participant U as 用户
    participant FE as RepoBride UI
    participant API as /api/chat
    participant A as ChatAgent
    participant T as 工具 / RAG / MCP
    U->>FE: 输入研发问题
    FE->>API: POST /api/chat/stream (SSE)
    API->>A: 注入仓库上下文与证据
    A->>T: 原生工具调用
    T-->>A: 工具结果 / 证据 / Skill 校验
    A-->>FE: thought / tool_use / tool_result / delta
    A-->>FE: final（回答、引用、usage、上下文诊断）
    FE-->>U: 流式 Markdown + 可展开执行详情
```

---

## 界面预览

> 截图来自本地真实运行实例，路径为仓库内相对路径。Skills 截图中的本机路径已脱敏。

| Agent 工作台 | Agent 证据回答与引用 |
| --- | --- |
| ![Agent 工作台](docs/screenshots/agent-workspace-light.png) | ![Agent 证据回答](docs/screenshots/agent-chat-evidence.png) |

| 执行详情侧栏 | PR diff |
| --- | --- |
| ![执行详情](docs/screenshots/chat-trace.png) | ![PR diff](docs/screenshots/pr-diff.png) |

| Issue 分析 | PR 审查 |
| --- | --- |
| ![Issue 分析](docs/screenshots/issues.png) | ![PR 审查](docs/screenshots/pr-review.png) |

| CI 排障 | RAG 工作室 |
| --- | --- |
| ![CI 排障](docs/screenshots/ci-debug.png) | ![RAG 工作室](docs/screenshots/rag-studio.png) |

| Skills 与 MCP | Eval 评测 |
| --- | --- |
| ![Skills 与 MCP](docs/screenshots/skills-mcp.png) | ![Eval 评测](docs/screenshots/eval.png) |

| 工作流记录 | 仓库管理 |
| --- | --- |
| ![工作流记录](docs/screenshots/workflow-runs.png) | ![仓库管理](docs/screenshots/repos.png) |

> 说明：演示环境未配置 LLM 与 RAGAS Judge。工作流截图来自无 LLM 模式下真实执行的 `repo_health` 计划；它不是一次完整的多 Agent 任务链。完整多 Agent 编排代码位于 `backend/app/services/agents/`。

更多截图：[移动端](docs/screenshots/mobile-agent.png) · [深色模式](docs/screenshots/agent-workspace-dark.png) · [1280px](docs/screenshots/agent-workspace-1280.png) · [1920px](docs/screenshots/agent-workspace-1920.png)

---

## 快速开始

### 0. 前置依赖

- Node.js 20+
- Python 3.11 / 3.12
- Docker Desktop（用于 PostgreSQL + Milvus）

### 1. 配置环境变量

在仓库根目录复制配置模板：

```bash
cp .env.example .env
# 按需填写 DATABASE_URL / MILVUS_URI / LLM_API_KEY / EMBEDDING_* 等
```

后端从仓库根目录的 `.env` 读取配置；若同时存在 `backend/.env`，其中的同名变量会覆盖根目录配置。Docker Compose 同样读取根目录 `.env`。`.env` 已被 `.gitignore` 忽略，请勿提交真实密钥。

### 2. 启动基础设施

```bash
docker compose up -d postgres etcd minio milvus
```

默认容器、数据库和卷使用 `repobride-*` / `repobride_*` 命名。

停止服务可执行 `docker compose down`；如需同时删除本地数据卷，使用 `docker compose down -v`（会清空容器数据）。

### 3. 启动后端

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

- API：<http://localhost:8000>
- OpenAPI 文档：<http://localhost:8000/docs>
- 健康检查：<http://localhost:8000/health>

### 4. 启动前端

```bash
cd frontend
npm install
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000 npm run dev
```

访问 <http://localhost:3000>。

### 5. 生产构建

```bash
cd frontend
npm run build
npm run start
```

本地演示脚本：`scripts/start-local.ps1`（默认 8000 / 3000，可通过参数覆盖）。

---

## 开发与测试

```bash
# 后端：运行全部测试
cd backend
pytest app/tests -q

# 前端：类型检查、Lint 与生产构建
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```

部分后端用例会访问数据库、向量库或模型配置；运行前请先按上文启动基础设施，并在 `.env` 中完成对应配置。

---

## 环境变量

| 变量 | 说明 |
| --- | --- |
| `APP_NAME` | API 应用名，默认 `RepoBride` |
| `DATABASE_URL` | PostgreSQL 连接串 |
| `MILVUS_ENABLED` / `MILVUS_URI` / `MILVUS_COLLECTION` | 向量检索配置 |
| `EMBEDDING_PROVIDER` / `EMBEDDING_MODEL` / `EMBEDDING_DIMENSIONS` | Embedding 配置 |
| `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` | OpenAI-compatible 对话模型 |
| `RAGAS_ENABLED` / `RAGAS_JUDGE_*` | Eval Judge 配置 |
| `GITHUB_TOKEN` | 私有仓库同步与 GitHub 操作（可选） |
| `AUTO_SYNC_ENABLED` / `AUTO_SYNC_INTERVAL_SECONDS` | 定时同步 |
| `TOKEN_ENCRYPTION_KEY` | 仓库 Token 加密密钥 |
| `NEXT_PUBLIC_API_BASE_URL` | 前端访问的后端地址 |

完整列表见 [.env.example](.env.example)。

---

## 项目结构

```text
RepoBride/
├─ frontend/
│  ├─ app/                     # App Router 页面
│  ├─ components/
│  │  ├─ brand/                # Logo 与品牌标识
│  │  ├─ layout/               # 应用外壳、侧边栏、顶部工具栏
│  │  ├─ providers/            # React Query、主题与仓库上下文
│  │  ├─ theme/                # 深浅色主题
│  │  ├─ ui/                   # 设计系统基础组件
│  │  ├─ domain/               # diff、分析轨迹
│  │  └─ rag/                  # 检索设置
│  ├─ features/
│  │  ├─ agent/                # Agent 工作台：类型、工具、Hook、面板
│  │  └─ analysis/             # 通用 SSE 分析 Hook
│  └─ lib/                     # API、品牌、导航、格式化、状态映射
├─ backend/
│  ├─ app/api/routes/          # FastAPI 路由
│  ├─ app/services/agents/     # ChatAgent、专用 Agent、工作流编排
│  ├─ app/services/rag/        # 解析、切片、Embedding、检索、重排、问答
│  ├─ app/services/skills/     # Skill Runtime
│  ├─ app/mcp/                 # 记忆 MCP Server
│  └─ app/tests/               # 后端测试
├─ docs/
│  ├─ architecture/            # 系统设计、Agent 工作流、数据库与安全
│  ├─ api/                     # API 文档
│  ├─ screenshots/             # 实际运行截图
│  ├─ design-system.md         # 设计令牌与组件规范
│  └─ testing.md               # 测试与验证记录
├─ scripts/                    # 本地启动与索引脚本
├─ docker-compose.yml
└─ .env.example
```

---

## 验证状态

以下结果来自当前本地环境，未配置的模型能力不会被描述为已通过：

- TypeScript 类型检查、ESLint、Next.js 生产构建通过。
- 后端测试在不同环境配置下共 209 项通过；聊天相关回归测试 23 项通过。
- Playwright 完成 19 项核心交互检查，覆盖主题、侧栏、会话、分析、diff、日志、知识库与移动端。
- 浏览器宽度 1920 / 1440 / 1280 / 768 / 390 检查，无横向溢出。
- 详细说明见 [docs/testing.md](docs/testing.md)。

---

## 已知限制

- 当前演示环境未配置 `LLM_API_KEY`，开放式对话会使用预取证据回答或在证据不足时明确提示；复杂多轮生成需要配置模型。
- 本地 Qwen Embedding 已可加载，但 Milvus 向量集合为空；全量向量重建在 CPU 上耗时过长未完成。当前 RAG 使用真实关键词/混合检索证据，不能据此宣称完整向量 RAG 已跑通。
- RAGAS Eval 需要可用的 Judge 模型；未配置时评测状态为不完整/未评测，不会伪造通过。
- GitLab / Gitee 仅有界面能力预留，真实同步尚未实现，界面会明确标记「未支持」。
- GitHub clone / PR 分支快照受当前网络限制；后端会返回真实错误，分析继续使用数据库中的 diff。
- 代码知识图谱、记忆与向量能力按仓库隔离；首次部署需要重新同步仓库并建立索引。

---

## 常见问题

- **后端启动时报数据库连接失败**：先执行 `docker compose up -d postgres`，并确认 `.env` 中的 `DATABASE_URL` 与 `docker-compose.yml` 的端口、用户名和密码一致。
- **前端请求后端失败或出现 CORS 错误**：确认后端已启动，`NEXT_PUBLIC_API_BASE_URL` 指向实际后端地址，并将前端来源加入 `CORS_ORIGINS`。
- **私有仓库同步失败**：在 `.env` 中配置 `GITHUB_TOKEN`，私有仓库需要 `repo` 权限；未配置 Token 时只能访问公开仓库，并受 GitHub 匿名 API 速率限制。
- **对话或评测显示降级/未评测**：这是未配置 `LLM_API_KEY`、Embedding 或 RAGAS Judge 时的预期行为，界面会明确标记，不会伪造通过结果。

---

## 文档

- [系统设计](docs/architecture/system_design.md)
- [Agent 工作流](docs/architecture/agent_workflow.md)
- [数据库结构](docs/architecture/database_schema.md)
- [安全说明](docs/architecture/security.md)
- [API 概览](docs/api/openapi.md)
- [设计系统](docs/design-system.md)
- [测试与验证](docs/testing.md)
- [RAG 示例文档](docs/examples/rag_employee_handbook.md)

---

## License

本仓库未声明开源许可证。未经作者书面许可，不得复制、再分发或用于商业用途。第三方依赖遵循其各自许可证。

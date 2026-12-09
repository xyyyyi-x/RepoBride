# 测试与验证记录

日期：2026-12-09  
环境：Windows 11 · Chrome · Node 24.22 · Python 3.12.16 · PostgreSQL/pgvector · Milvus 2.5.4

本文件记录当前本地环境实际执行的验证，不将未配置的模型能力描述为已通过。

## 1. 前端工程检查

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 依赖安装 | `npm install` | PASS |
| TypeScript | `npx tsc --noEmit` | PASS（0 error） |
| ESLint | `npx next lint` | PASS（0 warning / 0 error） |
| 生产构建 | `npm run build` | PASS（20 个路由） |
| 运行时控制台 | Playwright 监听 console/pageerror | 主要页面 0 error |
| 网络失败 | Playwright `requestfailed` | 后端在线时主要页面 0 failed |

## 2. 响应式与视觉检查

Playwright 使用真实 Chrome，截图保存在 [screenshots](screenshots/)。

| 宽度 | 页面 | 横向溢出 | 结果 |
| --- | --- | --- | --- |
| 1920 × 1080 | Agent 工作台 | 无 | PASS |
| 1440 × 900 | 全部主要路由 | 无 | PASS |
| 1280 × 800 | Agent 工作台 | 无 | PASS（右侧上下文自动收起） |
| 768 × 900 | Agent 工作台 | 无 | PASS |
| 390 × 844 | Agent 工作台 | 无 | PASS |

深色模式：切换、`localStorage` 持久化、刷新后保持均通过。

已检查：导航折叠、会话/工作区滚动、表格横向滚动、PR diff 横向滚动、日志容器、抽屉、空状态、错误状态、移动端导航。

## 3. 核心交互（Playwright）

19 项交互检查全部通过：

| 检查 | 结果 |
| --- | --- |
| 页面加载与 Metadata | PASS |
| 全局仓库选择持久化 | PASS |
| 深色主题切换与持久化 | PASS |
| 侧栏折叠（236 → 60px） | PASS |
| 新建会话 draft | PASS |
| 右侧 PR 上下文 Tab 与详情 | PASS |
| 仓库连接抽屉 | PASS |
| GitLab/Gitee 「未支持」标识 | PASS |
| Esc 关闭抽屉 | PASS |
| Issue Agent SSE 结果与 trace | PASS |
| PR 文件 diff 渲染（63 行） | PASS |
| CI 日志查看器 | PASS |
| 知识库详情 | PASS |
| 移动端导航 | PASS |
| 移动端会话抽屉 | PASS |
| 移动端无横向溢出 | PASS |

补充人工验证：

- Agent SSE 流式回答（预取证据模式）成功，回答带编号引用；引用持久化后可随历史恢复。
- 工具调用摘要与右侧执行详情显示真实工具事件。
- RAG 召回 2 条证据，Answer Gate 判定「证据充足」，生成模式「证据提取」，引用与分数正确。
- Issue/PR/CI 分析流完成 `trace → thinking_delta → final`。
- 操作草稿：创建 → 人工确认 → 状态 `executed`，审计记录写入，未调用外部渠道。
- 研发周报与多仓库周报使用真实 Issue/PR/CI 数据生成。
- 多 Agent 工作流：在无 LLM 模式下真实执行 `repo_health` 计划并持久化运行记录。

## 4. 后端测试

隔离 SQLite + 关闭外部服务的基线运行：

```text
205 passed, 4 failed in 22.08s
```

4 个失败项均因测试环境关闭了 Milvus / RAG LLM / RAGAS，而测试要求这些开关开启：

- `test_rag_quality_eval_runs_real_chatagent_and_rolls_back_eval_conversation`
- `test_answer_question_uses_llm_and_returns_numbered_sources`
- `test_add_documents_only_embeds_rag_sources`
- `test_repository_sync_respects_global_embedding_contract`

以 `MILVUS_ENABLED=true`、`RAG_LLM_ENABLED=true`、`RAGAS_ENABLED=true` 重跑上述 4 项：

```text
4 passed
```

引用持久化与历史读取变更后，重跑聊天相关测试：

```text
test_chat_feedback.py + test_conversation_deletion.py + test_chat_agent.py
23 passed
```

**结论：209 项测试在不同环境配置下全部通过，23 项聊天回归测试通过。** 这不是一次所有外部服务同时启用的完整端到端验收。

## 5. 模型与 RAG 验证

- 本地 `sentence-transformers` + `Qwen/Qwen3-Embedding-0.6B` 加载成功，输出 1024 维归一化向量。
- 当前 Milvus 向量集合为空；CPU 上重建 292 个分段耗时过长，已完成的重建尝试被中止，不能宣称向量索引已建立。
- 当前 RAG 使用真实 `keyword_recall → weighted_fusion → heuristic rerank` 证据（2–4 条），界面显示 Answer Gate、分数与降级重排状态。
- `vector_recall` 分支标记为 NOT_VERIFIED。
- 向量重建脚本保留在 `scripts/reindex_repo.py`，可在空闲时段执行。

## 6. 未验证 / 受限项

| 项目 | 状态 | 原因 |
| --- | --- | --- |
| LLM 开放式生成 | BLOCKED | 未配置 `LLM_API_KEY`；ChatAgent 使用预取证据回答 |
| RAGAS Judge 评分 | NOT_RUN | 未配置 Judge 模型 |
| 全量向量召回 | NOT_VERIFIED | Milvus 集合为空，重建未完成 |
| GitLab / Gitee 同步 | NOT_SUPPORTED | 尚未实现对应 API 适配 |
| GitHub clone / PR 快照 | BLOCKED | 当前网络限制；返回真实错误 |
| 真实 GitHub 写操作 | NOT_RUN | 未向远程仓库提交 Issue/评论/PR |

## 7. 结论

UI、工程构建、核心交互、SSE、分析与人工确认通过真实数据验证。完整 LLM 生成、全量向量召回与 RAGAS 仍依赖模型配置和索引重建，需在相应环境完成后另行验收。

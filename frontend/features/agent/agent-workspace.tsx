"use client";

import {
  AlertTriangle,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Command,
  Database,
  FileText,
  FolderGit2,
  GitPullRequest,
  History,
  ListTodo,
  LoaderCircle,
  MessageSquarePlus,
  Network,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Square,
  Trash2,
  Users,
  X
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { LogoMark } from "@/components/brand/logo";
import { FeedbackControls } from "@/components/feedback-controls";
import { useRepos } from "@/components/providers/repo-provider";
import {
  Badge,
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  IconButton,
  InlineNotice,
  Markdown,
  Segmented,
  StatusDot,
  Tabs,
  cn
} from "@/components/ui";
import type { ChatMessage, ChatTraceItem, KnowledgeGraphNode, WorkspaceTab } from "@/features/agent/types";
import { workspaceTabs } from "@/features/agent/types";
import { useAgentWorkspace } from "@/features/agent/hooks/use-agent-workspace";
import { AddProjectOverlay } from "@/features/agent/components/add-project-dialog";
import {
  CIAnalysisOverlay,
  IssueAnalysisOverlay,
  PRAnalysisOverlay
} from "@/features/agent/components/analysis-dialogs";
import { ContextDiagnostics } from "@/features/agent/components/context-diagnostics";
import { KnowledgeGraphWorkspace } from "@/features/agent/components/knowledge-graph-panel";
import { workspaceSelectionToGraphCenter } from "@/features/agent/components/knowledge-graph-utils";
import { MemoryHubWorkspace, MemoryIndexPromptCard } from "@/features/agent/components/memory-panel";
import { SkillMcpWorkspace } from "@/features/agent/components/skill-mcp-panel";
import { TeamWorkspace } from "@/features/agent/components/team-panel";
import { WorkflowPlanCard } from "@/features/agent/components/workflow-plan-card";
import {
  CategoryGroup,
  WorkspaceControls,
  WorkspaceDetail
} from "@/features/agent/components/workspace-list";
import { formatRelativeTime } from "@/lib/utils";

const workspaceTabLabels: Record<WorkspaceTab, string> = {
  Issue: "Issue",
  PR: "PR",
  CI: "CI",
  团队: "团队",
  "记忆&知识库": "知识",
  "技能&MCP": "Skills",
  图谱: "图谱"
};

const issueGroupMeta = {
  unanswered: { label: "待响应", color: "text-warning" },
  discussing: { label: "讨论中", color: "text-info" },
  decision: { label: "待决策", color: "text-violet-500" },
  accepted: { label: "已处理", color: "text-success" },
  rejected: { label: "已拒绝", color: "text-danger" },
  closed: { label: "已关闭", color: "text-muted" }
} as const;

const prGroupMeta = {
  reviewing: { label: "审查中", color: "text-info" },
  needsOwner: { label: "待负责人", color: "text-warning" },
  conflict: { label: "有冲突", color: "text-danger" },
  done: { label: "已完成", color: "text-success" },
  rejected: { label: "已拒绝", color: "text-muted" }
} as const;

const defaultPrompts = [
  "汇总当前仓库最近的 Issue，并给出优先级建议",
  "帮我审查最近一个 PR 的风险点",
  "分析最近失败的 CI，并给出排查步骤",
  "在项目知识中检索架构约定"
];

export function AgentWorkspacePage() {
  const ws = useAgentWorkspace();
  const { selectedRepoId: globalRepoId, setSelectedRepoId: setGlobalRepoId, refresh: refreshGlobalRepos } = useRepos();
  const [rightMode, setRightMode] = useState<"context" | "trace">("context");
  const [rightOpen, setRightOpen] = useState(true);
  const [traceMessageId, setTraceMessageId] = useState<string | null>(null);
  const [mobileSessionsOpen, setMobileSessionsOpen] = useState(false);
  const [mobileContextOpen, setMobileContextOpen] = useState(false);
  const [sessionFilter, setSessionFilter] = useState("");

  const globalRepoRef = useRef(globalRepoId);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!globalRepoId || globalRepoId === globalRepoRef.current) {
      globalRepoRef.current = globalRepoId;
      return;
    }
    globalRepoRef.current = globalRepoId;
    if (ws.selectedRepo?.id !== globalRepoId) void ws.activateRepoById(globalRepoId);
  }, [globalRepoId, ws]);

  useEffect(() => {
    if (ws.repos.length) void refreshGlobalRepos();
  }, [refreshGlobalRepos, ws.repos.length]);

  useEffect(() => {
    function onNewSession() {
      if (!ws.selectedRepo) return;
      setMobileSessionsOpen(false);
      void ws.addConversation(ws.selectedRepo);
      window.setTimeout(() => composerRef.current?.focus(), 80);
    }
    window.addEventListener("repobride:new-session", onNewSession);
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1" && ws.selectedRepo) {
      window.history.replaceState(null, "", window.location.pathname);
      onNewSession();
    }
    return () => window.removeEventListener("repobride:new-session", onNewSession);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws.selectedRepo?.id]);

  const conversations = ws.selectedRepoConversations;
  const filteredConversations = useMemo(() => {
    const query = sessionFilter.trim().toLowerCase();
    return query ? conversations.filter((item) => item.title.toLowerCase().includes(query)) : conversations;
  }, [conversations, sessionFilter]);

  const latestTraceMessage = useMemo(() => {
    const target = traceMessageId ? ws.messages.find((item) => item.id === traceMessageId) : undefined;
    if (target) return target;
    return [...ws.messages].reverse().find((item) => (item.traceItems?.length ?? 0) > 0);
  }, [traceMessageId, ws.messages]);

  function chooseRepo(repoId: string) {
    const repo = ws.repos.find((item) => item.id === repoId);
    if (!repo) return;
    setGlobalRepoId(repo.id);
    void ws.selectProject(repo);
  }

  function openTrace(messageId: string) {
    setTraceMessageId(messageId);
    setRightMode("trace");
    if (window.innerWidth < 1360) setMobileContextOpen(true);
    else setRightOpen(true);
  }

  function closeMobilePanels() {
    setMobileSessionsOpen(false);
    setMobileContextOpen(false);
  }

  const sessionPanel = (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <div className="grid gap-2 border-b border-border p-3">
        <div className="flex items-center justify-between">
          <div className="eyebrow">当前仓库</div>
          <span className="text-2xs text-faint">{ws.repos.length} 个</span>
        </div>
        <select
          value={ws.selectedRepo?.id ?? ""}
          onChange={(event) => chooseRepo(event.target.value)}
          className="h-8 w-full min-w-0 rounded-md border border-border bg-surface px-2 text-xs text-foreground outline-none focus:border-brand/60"
          aria-label="切换仓库"
        >
          {ws.repos.length === 0 && <option value="">尚未连接仓库</option>}
          {ws.repos.map((repo) => (
            <option key={repo.id} value={repo.id}>
              {repo.full_name}
            </option>
          ))}
        </select>
        <Button variant="primary" size="md" className="w-full" onClick={() => ws.selectedRepo && ws.addConversation(ws.selectedRepo)} disabled={!ws.selectedRepo}>
          <Plus className="h-3.5 w-3.5" /> 新建会话
        </Button>
      </div>

      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
          <input
            value={sessionFilter}
            onChange={(event) => setSessionFilter(event.target.value)}
            placeholder="搜索会话"
            className="h-7 w-full rounded-md border border-transparent bg-sunken pl-7 pr-2 text-xs text-foreground outline-none placeholder:text-faint focus:border-border"
          />
        </div>
        <span className="shrink-0 text-2xs text-faint">{filteredConversations.length}</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin p-2">
        {ws.isDraftConversation && (
          <button
            type="button"
            onClick={() => composerRef.current?.focus()}
            className="mb-1 flex w-full items-start gap-2 rounded-md border border-brand/25 bg-brand-50 px-2.5 py-2 text-left"
          >
            <MessageSquarePlus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium text-brand">新会话</span>
              <span className="mt-0.5 block text-2xs text-brand/70">发送第一条消息后自动保存</span>
            </span>
          </button>
        )}
        {filteredConversations.map((conversation) => {
          const active = ws.selectedConversationId === conversation.id;
          return (
            <div key={conversation.id} className="group relative">
              <button
                type="button"
                onClick={() => {
                  if (!ws.selectedRepo) return;
                  setGlobalRepoId(ws.selectedRepo.id);
                  void ws.selectConversation(ws.selectedRepo, conversation);
                  setMobileSessionsOpen(false);
                }}
                className={cn(
                  "flex w-full flex-col gap-1 rounded-md px-2.5 py-2 pr-8 text-left transition",
                  active ? "bg-brand-50" : "hover:bg-sunken"
                )}
                title={conversation.title}
              >
                <span className={cn("truncate text-xs font-medium", active ? "text-brand" : "text-foreground")}>{conversation.title}</span>
                <span className="flex items-center gap-1.5 text-2xs text-faint">
                  <span>{formatRelativeTime(conversation.updated_at)}</span>
                  <span>·</span>
                  <span>{conversation.message_count} 条</span>
                </span>
              </button>
              <button
                type="button"
                title="删除会话"
                aria-label={`删除会话 ${conversation.title}`}
                onClick={() => ws.selectedRepo && void ws.removeConversation(ws.selectedRepo, conversation)}
                className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded text-faint opacity-0 transition hover:bg-danger/10 hover:text-danger group-hover:opacity-100"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          );
        })}
        {filteredConversations.length === 0 && !ws.isDraftConversation && (
          <div className="px-3 py-8 text-center text-xs leading-5 text-faint">
            {sessionFilter ? "没有匹配的会话。" : "还没有会话。新建一个 Agent 会话开始工作。"}
          </div>
        )}
      </div>

      <div className="border-t border-border p-3">
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded bg-sunken px-1 py-1.5">
            <div className="text-xs font-semibold text-foreground">{ws.issues.length}</div>
            <div className="text-2xs text-faint">Issue</div>
          </div>
          <div className="rounded bg-sunken px-1 py-1.5">
            <div className="text-xs font-semibold text-foreground">{ws.prs.length}</div>
            <div className="text-2xs text-faint">PR</div>
          </div>
          <div className="rounded bg-sunken px-1 py-1.5">
            <div className="text-xs font-semibold text-foreground">{ws.runs.length}</div>
            <div className="text-2xs text-faint">CI</div>
          </div>
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-2xs text-faint">
          <ShieldCheck className="h-3 w-3" /> 会话与知识按仓库隔离
        </div>
      </div>
    </div>
  );

  const contextPanel = (
    <RightPanel
      ws={ws}
      mode={rightMode}
      onModeChange={setRightMode}
      traceMessage={latestTraceMessage}
      onClose={() => {
        setRightOpen(false);
        setMobileContextOpen(false);
      }}
      onOpenGraphNode={(node) => ws.openNodeInWorkspace(node)}
    />
  );

  return (
    <div className="relative flex h-full min-h-0 overflow-hidden bg-canvas">
      <aside className="hidden w-[236px] shrink-0 border-r border-border lg:block">{sessionPanel}</aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-12 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3 py-1.5 lg:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <IconButton label="打开会话列表" icon={History} onClick={() => setMobileSessionsOpen(true)} className="lg:hidden" />
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-2">
                <h1 className="truncate text-sm font-semibold text-foreground">
                  {ws.selectedConversation?.title || (ws.isDraftConversation ? "新会话" : "Agent 工作台")}
                </h1>
                {ws.loading && <Badge tone="info" dot>生成中</Badge>}
              </div>
              <div className="flex min-w-0 items-center gap-1.5 text-2xs text-faint">
                <FolderGit2 className="h-3 w-3 shrink-0" />
                <span className="max-w-[190px] truncate">{ws.selectedRepo?.full_name || "未选择仓库"}</span>
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">SSE 流式</span>
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">{ws.planMode ? "计划模式" : "对话模式"}</span>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <IconButton label="刷新仓库数据" icon={RefreshCw} onClick={() => void ws.refreshSelectedRepo()} disabled={!ws.selectedRepo || ws.syncing} className={ws.syncing ? "animate-spin" : undefined} />
            <IconButton label="打开上下文面板" icon={PanelRightOpen} onClick={() => setMobileContextOpen(true)} className="min-[1360px]:hidden" />
            <IconButton
              label={rightOpen ? "收起右侧面板" : "展开右侧面板"}
              icon={rightOpen ? PanelRightClose : PanelRightOpen}
              onClick={() => setRightOpen((value) => !value)}
              className="hidden min-[1360px]:inline-flex"
            />
          </div>
        </header>

        <div ref={ws.chatScrollRef} className="min-h-0 flex-1 overflow-y-auto scroll-thin">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 lg:px-8">
            {ws.isEmptyConversation && ws.selectedRepo ? (
              <WelcomePanel
                repoName={ws.selectedRepo?.full_name}
                prompts={ws.promptSuggestions.length ? ws.promptSuggestions : defaultPrompts}
                loadingPrompts={ws.loadingPrompts}
                onAsk={(prompt) => void ws.askAgent(prompt)}
                disabled={!ws.selectedRepo || ws.loading}
                onRefreshPrompts={() => void ws.refreshPromptSuggestions()}
              />
            ) : null}

            {ws.messages.filter((item) => !item.id.startsWith("welcome-")).map((item, index) => (
              <MessageRow
                key={item.id}
                item={item}
                index={index}
                repoId={ws.selectedRepo?.id}
                conversationId={ws.selectedConversation?.id}
                loading={ws.loading}
                onExecutePlan={() => void ws.executeWorkflowPlan(item.id)}
                onToggleTrace={() => ws.toggleAssistantTrace(item.id)}
                onToggleContext={() => ws.toggleContextDiagnostics(item.id)}
                onOpenTrace={() => openTrace(item.id)}
                onFeedbackSaved={(feedback) =>
                  ws.setMessages((current) => current.map((message) => (message.id === item.id ? { ...message, feedback } : message)))
                }
              />
            ))}

            {ws.selectedRepo && ws.isEmptyConversation && ws.selectedProjectIndexState && !ws.indexSnoozed && ws.selectedProjectIndexState.status !== "ready" && (
              <MemoryIndexPromptCard
                repo={ws.selectedRepo}
                state={ws.selectedProjectIndexState}
                scanning={ws.indexScanningRepoId === ws.selectedRepo.id || ws.selectedProjectIndexState.status === "building"}
                error={ws.indexActionError}
                onStartScan={ws.startProjectIndexScan}
                onSnooze={ws.snoozeProjectIndexPrompt}
              />
            )}

            {!ws.selectedRepo && (
              <EmptyState
                icon={FolderGit2}
                title="还没有可用的仓库上下文"
                description="先连接一个 GitHub 仓库或本地 Git 仓库，之后就能在对话中使用代码、Issue、PR、CI 与知识库。"
                action={
                  <Button variant="primary" onClick={ws.openAddProject}>
                    <Plus className="h-4 w-4" /> 连接仓库
                  </Button>
                }
              />
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-border bg-surface px-4 pb-3 pt-2.5 lg:px-8">
          <div className="mx-auto w-full max-w-4xl">
            {!ws.isEmptyConversation && (
            <div className="mb-2 flex items-center gap-2 overflow-x-auto scroll-thin">
              {ws.loadingPrompts && ws.promptSuggestions.length === 0 && (
                <span className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border border-border bg-sunken px-2.5 text-2xs text-muted">
                  <LoaderCircle className="h-3 w-3 animate-spin" /> 正在生成推荐问题{ws.promptLoadingDots}
                </span>
              )}
              {ws.promptSuggestions.slice(0, 4).map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void ws.askAgent(prompt)}
                  disabled={!ws.selectedRepo || ws.loading || ws.loadingPrompts}
                  className="max-w-[280px] shrink-0 truncate rounded-full border border-border bg-sunken px-2.5 py-1 text-2xs text-muted transition hover:border-brand/30 hover:bg-brand-50 hover:text-brand disabled:opacity-50"
                  title={prompt}
                >
                  {prompt}
                </button>
              ))}
              {ws.promptSuggestions.length > 0 && (
                <button
                  type="button"
                  onClick={() => void ws.refreshPromptSuggestions()}
                  disabled={!ws.selectedRepo || ws.loading || ws.loadingPrompts}
                  className="ml-auto inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-faint transition hover:text-foreground disabled:opacity-40"
                  title="刷新推荐问题"
                  aria-label="刷新推荐问题"
                >
                  <RefreshCw className={cn("h-3 w-3", ws.loadingPrompts && "animate-spin")} />
                </button>
              )}
            </div>
            )}

            <div className="rounded-lg border border-border bg-surface p-1.5 shadow-card focus-within:border-brand/40 focus-within:ring-2 focus-within:ring-brand/10">
              <textarea
                ref={composerRef}
                value={ws.message}
                onChange={(event) => ws.setMessage(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    if (!ws.loading) {
                      ws.planMode ? void ws.createWorkflowPlan() : void ws.askAgent();
                    }
                  }
                }}
                placeholder={ws.selectedRepo ? `询问 ${ws.selectedRepo.name || ws.selectedRepo.full_name} 的代码、Issue、PR、CI 或项目知识…` : "先连接一个仓库"}
                disabled={!ws.selectedRepo}
                rows={2}
                className="max-h-40 min-h-[52px] w-full resize-none bg-transparent px-2.5 py-1.5 text-md leading-6 text-foreground outline-none placeholder:text-faint disabled:cursor-not-allowed"
              />
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => ws.setPlanMode((value) => !value)}
                    disabled={ws.loading || !ws.selectedRepo}
                    className={cn(
                      "inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-2xs font-medium transition",
                      ws.planMode ? "bg-brand-50 text-brand" : "text-muted hover:bg-sunken hover:text-foreground"
                    )}
                    title={ws.planMode ? "切换到对话模式" : "切换到多 Agent 计划模式"}
                  >
                    <ListTodo className="h-3.5 w-3.5" />
                    {ws.planMode ? "计划模式" : "对话模式"}
                  </button>
                  <span className="hidden text-2xs text-faint sm:inline">Enter 发送 · Shift + Enter 换行</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {ws.loading && (
                    <Button variant="secondary" size="sm" onClick={ws.stopAgentResponse} title="停止生成">
                      <Square className="h-3 w-3 fill-current" /> 停止
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => (ws.loading ? ws.stopAgentResponse() : ws.planMode ? void ws.createWorkflowPlan() : void ws.askAgent())}
                    disabled={!ws.selectedRepo || (!ws.loading && !ws.message.trim())}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-brand text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-35 dark:text-[#0b0c10]"
                    title={ws.loading ? "停止生成" : ws.planMode ? "生成执行计划" : "发送消息"}
                    aria-label={ws.loading ? "停止生成" : "发送消息"}
                  >
                    {ws.loading ? <Square className="h-3.5 w-3.5 fill-current" /> : <ArrowUp className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>
            <div className="mt-1.5 flex items-center justify-between px-1 text-[10px] text-faint">
              <span className="truncate">工具调用、证据与工作流结果均来自真实后端事件。</span>
              <span className="shrink-0">{ws.planMode ? "Planner → Agents → Observer → Synthesis" : "ChatAgent · 原生工具调用"}</span>
            </div>
          </div>
        </div>
      </section>

      {rightOpen && (
        <aside className="hidden w-[368px] shrink-0 border-l border-border bg-surface min-[1360px]:flex">{contextPanel}</aside>
      )}

      <Drawer open={mobileSessionsOpen} onClose={() => setMobileSessionsOpen(false)} title="会话与仓库" width="max-w-sm">
        {sessionPanel}
      </Drawer>
      <Drawer open={mobileContextOpen} onClose={() => setMobileContextOpen(false)} title="工作上下文" width="max-w-md">
        {contextPanel}
      </Drawer>

      {ws.isAddProjectOpen && (
        <AddProjectOverlay
          source={ws.projectSource}
          repoUrl={ws.projectUrl}
          localPath={ws.projectLocalPath}
          cloneParentDir={ws.projectCloneParentDir}
          provider={ws.projectProvider}
          apiBaseUrl={ws.projectApiBaseUrl}
          token={ws.projectToken}
          loading={ws.connectingProject}
          status={ws.addProjectStatus}
          onSourceChange={ws.setProjectSource}
          onRepoUrlChange={ws.setProjectUrl}
          onLocalPathChange={ws.setProjectLocalPath}
          onCloneParentDirChange={ws.setProjectCloneParentDir}
          onProviderChange={(value) => {
            ws.setProjectProvider(value);
            if (value === "github") ws.setProjectApiBaseUrl("https://api.github.com");
            if (value === "github_compatible") ws.setProjectApiBaseUrl("https://api.example.com");
          }}
          onApiBaseUrlChange={ws.setProjectApiBaseUrl}
          onTokenChange={ws.setProjectToken}
          onConnect={ws.connectProject}
          onClose={ws.closeAddProject}
        />
      )}
      {ws.analysisModalIssue && (
        <IssueAnalysisOverlay
          issue={ws.analysisModalIssue}
          analysis={ws.issueAnalysisById[ws.analysisModalIssue.id]?.result}
          traceItems={ws.issueAnalysisTraceById[ws.analysisModalIssue.id] ?? []}
          loading={ws.analyzingIssueId === ws.analysisModalIssue.id}
          error={ws.issueAnalysisError}
          onRetry={() => ws.analyzeIssue(ws.analysisModalIssue!)}
          onClose={() => {
            ws.setAnalysisModalIssueId(null);
            ws.setIssueAnalysisError(null);
          }}
        />
      )}
      {ws.analysisModalPr && (
        <PRAnalysisOverlay
          pr={ws.analysisModalPr}
          analysis={ws.prAnalysisById[ws.analysisModalPr.id]?.result}
          traceItems={ws.prAnalysisTraceById[ws.analysisModalPr.id] ?? []}
          loading={ws.analyzingPrId === ws.analysisModalPr.id}
          error={ws.prAnalysisError}
          onRetry={() => ws.analyzePr(ws.analysisModalPr!)}
          onClose={() => {
            ws.setAnalysisModalPrId(null);
            ws.setPrAnalysisError(null);
          }}
        />
      )}
      {ws.analysisModalRun && (
        <CIAnalysisOverlay
          run={ws.analysisModalRun}
          analysis={ws.ciAnalysisById[ws.analysisModalRun.id]?.result}
          traceItems={ws.ciAnalysisTraceById[ws.analysisModalRun.id] ?? []}
          loading={ws.analyzingRunId === ws.analysisModalRun.id}
          error={ws.ciAnalysisError}
          onRetry={() => ws.analyzeCi(ws.analysisModalRun!)}
          onClose={() => {
            ws.setAnalysisModalRunId(null);
            ws.setCiAnalysisError(null);
          }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Message rendering                                                   */
/* ------------------------------------------------------------------ */

function MessageRow({
  item,
  index,
  repoId,
  conversationId,
  loading,
  onExecutePlan,
  onToggleTrace,
  onToggleContext,
  onOpenTrace,
  onFeedbackSaved
}: {
  item: ChatMessage;
  index: number;
  repoId?: string;
  conversationId?: string;
  loading: boolean;
  onExecutePlan: () => void;
  onToggleTrace: () => void;
  onToggleContext: () => void;
  onOpenTrace: () => void;
  onFeedbackSaved: (feedback: NonNullable<ChatMessage["feedback"]>) => void;
}) {
  const isUser = item.role === "user";
  const isWelcome = item.id.startsWith("welcome-");
  const traceItems = item.traceItems ?? [];
  const failedTools = (item.toolCalls ?? []).filter((call) => call.status === "error");

  if (isUser) {
    return (
      <div className="flex justify-end animate-fade-in">
        <div className="max-w-[82%] rounded-lg rounded-tr-sm border border-border bg-sunken px-3.5 py-2.5">
          <div className="whitespace-pre-wrap text-md leading-6 text-foreground">{item.content}</div>
        </div>
      </div>
    );
  }

  return (
    <article className="flex gap-3 animate-fade-in">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand text-white dark:text-[#0b0c10]">
        <LogoMark size={18} className="text-transparent" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-foreground">RepoBride Agent</span>
          {item.route && <Badge tone="neutral" mono>{item.route}</Badge>}
          {item.responsePending && <Badge tone="info" dot>生成中</Badge>}
          {item.planStatus === "executing" && <Badge tone="violet" dot>工作流执行中</Badge>}
          {item.planStatus === "done" && <Badge tone="success">工作流完成</Badge>}
          {item.planStatus === "error" && <Badge tone="danger">工作流失败</Badge>}
        </div>

        {item.workflowPlan && (
          <WorkflowPlanCard
            plan={item.workflowPlan}
            status={item.planStatus ?? "ready"}
            disabled={loading || Boolean(item.responsePending) || item.planStatus === "done"}
            onExecute={onExecutePlan}
          />
        )}

        {item.content.trim() ? (
          <div className={cn(item.workflowPlan && "mt-3", item.responsePending && "streaming-caret")}>
            <Markdown content={item.content} />
          </div>
        ) : traceItems.length === 0 ? (
          <div className="flex items-center gap-2 py-1 text-sm text-muted">
            <LoaderCircle className="h-3.5 w-3.5 animate-spin text-brand" /> Agent 正在分析仓库上下文…
          </div>
        ) : null}

        {traceItems.length > 0 && (
          <ToolTraceSummary items={traceItems} collapsed={item.responsePending ? false : item.traceCollapsed !== false} onToggle={onToggleTrace} onOpen={onOpenTrace} />
        )}

        {item.compressionStats && Object.keys(item.compressionStats).length > 0 && (
          <ContextDiagnostics
            compressionStats={item.compressionStats}
            progressiveCompaction={item.progressiveCompaction ?? {}}
            modelUsage={item.modelUsage ?? []}
            contextDiagnostics={item.contextDiagnostics ?? {}}
            collapsed={item.contextCollapsed !== false}
            onToggle={onToggleContext}
          />
        )}

        {(item.citations?.length ?? 0) > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-border pt-2">
            <span className="text-2xs font-medium text-faint">引用</span>
            {item.citations!.slice(0, 8).map((citation, citationIndex) => (
              <span key={`${citationIndex}-${citation.source_id ?? citation.title ?? "citation"}`} className="inline-flex max-w-[260px] items-center gap-1 truncate rounded border border-border bg-sunken px-1.5 py-0.5 text-2xs text-muted" title={citation.title ?? citation.source_type}>
                <span className="text-brand">[{citationIndex + 1}]</span>
                <span className="truncate">{citation.title || citation.source_type || "evidence"}</span>
              </span>
            ))}
          </div>
        )}

        {item.responsePending && traceItems.length > 0 && (
          <div className="mt-2 flex items-center gap-2 text-2xs text-muted">
            <StatusDot tone="info" pulse /> 工具结果已收集，正在整理最终回答…
          </div>
        )}

        {!item.responsePending && (item.route || failedTools.length > 0 || item.messageId) && (
          <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border pt-2 text-2xs text-faint">
            {item.route && <span className="font-mono">{item.route}</span>}
            <span>{item.toolCalls?.length ?? 0} tools</span>
            {failedTools.length > 0 && (
              <span className="text-danger" title={failedTools.map((call) => `${call.tool_name}: ${call.error ?? "failed"}`).join("\n")}>
                {failedTools.length} failed
              </span>
            )}
            {traceItems.length > 0 && (
              <button type="button" onClick={onOpenTrace} className="font-medium text-brand hover:underline">
                执行详情
              </button>
            )}
            {isWelcome && <span>上下文提示</span>}
            {item.messageId && repoId && conversationId && (
              <span className="ml-auto">
                <FeedbackControls repoId={repoId} conversationId={conversationId} messageId={item.messageId} initialFeedback={item.feedback} onSaved={onFeedbackSaved} />
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function ToolTraceSummary({
  items,
  collapsed,
  onToggle,
  onOpen
}: {
  items: ChatTraceItem[];
  collapsed: boolean;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const toolCount = items.filter((item) => item.kind === "tool" || item.kind === "error").length;
  const running = items.filter((item) => item.status === "running").length;
  const errors = items.filter((item) => item.status === "error").length;
  const skills = [...new Set(items.map((item) => item.skillTitle).filter(Boolean))];

  return (
    <div className="mt-2 overflow-hidden rounded-md border border-border bg-surface">
      <div className="flex items-center gap-2 px-2.5 py-1.5">
        <button type="button" onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <ChevronDown className={cn("h-3 w-3 shrink-0 text-faint transition", collapsed && "-rotate-90")} />
          <span className="text-2xs font-semibold text-foreground">执行过程</span>
          <span className="text-2xs text-faint">
            {toolCount} 个工具 · {items.length} 条事件
            {skills.length ? ` · Skill ${skills.join(" / ")}` : ""}
          </span>
        </button>
        <span className={cn("shrink-0 text-2xs font-medium", errors ? "text-danger" : running ? "text-info" : "text-success")}>
          {running ? "运行中" : errors ? `${errors} 个失败` : "已完成"}
        </span>
        <button type="button" onClick={onOpen} className="shrink-0 text-2xs font-medium text-brand hover:underline">
          侧栏
        </button>
      </div>
      {!collapsed && (
        <div className="max-h-72 space-y-1 overflow-y-auto scroll-thin border-t border-border bg-sunken/50 p-2">
          {items.map((item) => (
            <div key={item.id} className={cn("rounded border px-2 py-1.5 text-2xs leading-5", item.status === "error" ? "border-danger/20 bg-danger/5 text-danger" : item.status === "running" ? "border-info/20 bg-info/5" : "border-border bg-surface")}>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-foreground">{item.title}</span>
                {item.status === "running" ? <LoaderCircle className="h-3 w-3 shrink-0 animate-spin text-info" /> : item.status === "error" ? <AlertTriangle className="h-3 w-3 shrink-0" /> : <CheckCircle2 className="h-3 w-3 shrink-0 text-success" />}
              </div>
              {item.content && <div className="mt-0.5 line-clamp-3 whitespace-pre-wrap text-muted">{item.content}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function WelcomePanel({
  repoName,
  prompts,
  loadingPrompts,
  onAsk,
  disabled,
  onRefreshPrompts
}: {
  repoName?: string;
  prompts: string[];
  loadingPrompts: boolean;
  onAsk: (prompt: string) => void;
  disabled: boolean;
  onRefreshPrompts: () => void;
}) {
  return (
    <div className="flex flex-col items-center py-6 text-center animate-fade-in">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface shadow-card">
        <LogoMark size={36} className="text-brand" />
      </div>
      <h2 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">用一次对话，读懂整个仓库</h2>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
        {repoName ? (
          <>
            当前上下文：<span className="font-medium text-foreground">{repoName}</span>。可以让我分析 Issue、审查 PR、排查 CI，或检索项目知识与代码。
          </>
        ) : (
          "连接仓库后，RepoBride 会把代码、研发数据与知识组织成可追溯的 Agent 上下文。"
        )}
      </p>

      <div className="mt-6 grid w-full max-w-2xl gap-2 text-left sm:grid-cols-2">
        {prompts.slice(0, 4).map((prompt, index) => (
          <button
            key={prompt}
            type="button"
            disabled={disabled}
            onClick={() => onAsk(prompt)}
            className="group flex items-start gap-2.5 rounded-lg border border-border bg-surface px-3 py-2.5 transition hover:border-brand/35 hover:bg-brand-50/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-sunken text-2xs font-semibold text-muted group-hover:bg-brand-50 group-hover:text-brand">
              {index + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-xs leading-5 text-foreground">{prompt}</span>
            </span>
          </button>
        ))}
        {loadingPrompts && prompts.length === 0 && (
          <div className="col-span-2 flex items-center justify-center gap-2 rounded-lg border border-dashed border-border py-6 text-xs text-muted">
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> 正在基于当前仓库生成推荐任务…
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center gap-3 text-2xs text-faint">
        <button type="button" onClick={onRefreshPrompts} disabled={disabled || loadingPrompts} className="inline-flex items-center gap-1 hover:text-foreground disabled:opacity-40">
          <RefreshCw className={cn("h-3 w-3", loadingPrompts && "animate-spin")} /> 换一批推荐
        </button>
        <span>·</span>
        <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> 工具结果可追溯</span>
      </div>

      <div className="mt-7 grid w-full max-w-2xl grid-cols-1 gap-2 text-left sm:grid-cols-3">
        <Capability icon={Command} title="原生工具调用" text="代码检索、记忆召回、分析与草稿" />
        <Capability icon={Network} title="多 Agent 工作流" text="规划、专用 Agent、交叉检查与综合" />
        <Capability icon={Database} title="证据优先" text="RAG 引用与仓库隔离的上下文" />
      </div>
    </div>
  );
}

function Capability({ icon: Icon, title, text }: { icon: typeof Command; title: string; text: string }) {
  return (
    <div className="rounded-md border border-border bg-surface px-3 py-2.5">
      <Icon className="h-3.5 w-3.5 text-brand" />
      <div className="mt-1.5 text-xs font-medium text-foreground">{title}</div>
      <div className="mt-0.5 text-2xs leading-4 text-faint">{text}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Right panel                                                         */
/* ------------------------------------------------------------------ */

function RightPanel({
  ws,
  mode,
  onModeChange,
  traceMessage,
  onClose,
  onOpenGraphNode
}: {
  ws: ReturnType<typeof useAgentWorkspace>;
  mode: "context" | "trace";
  onModeChange: (mode: "context" | "trace") => void;
  traceMessage?: ChatMessage;
  onClose: () => void;
  onOpenGraphNode: (node: KnowledgeGraphNode) => void;
}) {
  const tabItems = workspaceTabs.map((tab) => ({
    value: tab,
    label: workspaceTabLabels[tab],
    count:
      tab === "Issue"
        ? ws.filteredIssues.length
        : tab === "PR"
          ? ws.filteredPrs.length
          : tab === "CI"
            ? ws.filteredRuns.length
            : undefined
  }));

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-surface">
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border px-2.5">
        <Segmented
          items={[
            { value: "context", label: "工作上下文" },
            { value: "trace", label: "执行详情" }
          ]}
          value={mode}
          onChange={onModeChange}
        />
        <IconButton label="关闭面板" icon={X} onClick={onClose} size="sm" />
      </div>

      {mode === "context" ? (
        <>
          <div className="shrink-0 overflow-x-auto scroll-thin border-b border-border px-1.5 py-1">
            <Tabs
              items={tabItems}
              value={ws.workspaceTab}
              size="sm"
              onChange={(tab) => {
                if (tab === "图谱" && ws.selectedRepo && ws.selectedWorkspaceItem) {
                  const center = workspaceSelectionToGraphCenter(ws.selectedWorkspaceItem);
                  if (center) void ws.loadKnowledgeGraph(ws.selectedRepo.id, center);
                }
                ws.setWorkspaceTab(tab);
              }}
            />
          </div>
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-1.5 text-2xs text-faint">
            <span>
              {ws.workspaceTab === "Issue" ? `${ws.filteredIssues.length} 个 Issue` : ws.workspaceTab === "PR" ? `${ws.filteredPrs.length} 个 PR` : ws.workspaceTab === "CI" ? `${ws.filteredRuns.length} 次运行` : "仓库上下文"}
            </span>
            <button type="button" onClick={() => void ws.refreshSelectedRepo()} disabled={!ws.selectedRepo || ws.syncing} className="inline-flex items-center gap-1 hover:text-foreground disabled:opacity-40">
              <RefreshCw className={cn("h-3 w-3", ws.syncing && "animate-spin")} /> 同步
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto scroll-thin p-3">
            {!ws.selectedRepo ? (
              <EmptyState icon={FolderGit2} title="未选择仓库" description="选择一个仓库后查看 Issue、PR、CI 与知识上下文。" />
            ) : ws.hasWorkspaceDetail ? (
              <WorkspaceDetail
                issue={ws.selectedIssue}
                pr={ws.selectedPr}
                run={ws.selectedRun}
                analyzingIssue={Boolean(ws.selectedIssue && ws.analyzingIssueId === ws.selectedIssue.id)}
                analyzingPr={Boolean(ws.selectedPr && ws.analyzingPrId === ws.selectedPr.id)}
                analyzingRun={Boolean(ws.selectedRun && ws.analyzingRunId === ws.selectedRun.id)}
                onAnalyzeIssue={ws.selectedIssue ? () => ws.analyzeIssue(ws.selectedIssue!) : undefined}
                onAnalyzePr={ws.selectedPr ? () => ws.analyzePr(ws.selectedPr!) : undefined}
                onAnalyzeRun={ws.selectedRun ? () => ws.analyzeCi(ws.selectedRun!) : undefined}
                onClose={() => ws.setSelectedWorkspaceItem(null)}
              />
            ) : (
              <WorkspaceTabContent
                ws={ws}
                onOpenGraphNode={onOpenGraphNode}
              />
            )}
          </div>
        </>
      ) : (
        <TraceDetail message={traceMessage} />
      )}
    </div>
  );
}

function WorkspaceTabContent({
  ws,
  onOpenGraphNode
}: {
  ws: ReturnType<typeof useAgentWorkspace>;
  onOpenGraphNode: (node: KnowledgeGraphNode) => void;
}) {
  const tab = ws.workspaceTab;
  if (tab === "Issue" || tab === "PR" || tab === "CI") {
    return (
      <div className="space-y-3">
        <WorkspaceControls
          query={ws.workspaceQuery}
          status={ws.workspaceStatus}
          owner={ws.workspaceOwner}
          time={ws.workspaceTime}
          owners={ws.ownerOptions}
          activeTab={tab}
          onQueryChange={(value) => {
            ws.setWorkspaceQuery(value);
            ws.setSelectedWorkspaceItem(null);
          }}
          onStatusChange={(value) => {
            ws.setWorkspaceStatus(value);
            ws.setSelectedWorkspaceItem(null);
          }}
          onOwnerChange={(value) => {
            ws.setWorkspaceOwner(value);
            ws.setSelectedWorkspaceItem(null);
          }}
          onTimeChange={(value) => {
            ws.setWorkspaceTime(value);
            ws.setSelectedWorkspaceItem(null);
          }}
        />
        {tab === "Issue" &&
          (ws.filteredIssues.length === 0 ? (
            <EmptyState icon={CircleDot} title="没有匹配的 Issue" description="调整筛选条件，或先同步仓库数据。" />
          ) : (
            ["unanswered", "discussing", "decision", "accepted", "rejected", "closed"].map((key) => {
              const meta = issueGroupMeta[key as keyof typeof issueGroupMeta];
              const items = ws.filteredIssues.filter((issue) => issueCategory(issue) === key);
              const groupKey = `issue-${key}`;
              return (
                <CategoryGroup
                  key={key}
                  label={meta.label}
                  color={meta.color}
                  count={items.length}
                  isCollapsed={ws.collapsedGroups[groupKey] ?? false}
                  onToggle={() => ws.toggleCategory(groupKey)}
                  items={items.map((issue) => ({
                    id: issue.id,
                    title: `#${issue.number} ${issue.title}`,
                    meta: issue.state,
                    detail: issue.body,
                    badges: issue.labels,
                    selected: ws.selectedWorkspaceItem?.type === "issue" && ws.selectedWorkspaceItem.id === issue.id,
                    onClick: () => ws.setSelectedWorkspaceItem({ type: "issue", id: issue.id })
                  }))}
                />
              );
            })
          ))}
        {tab === "PR" &&
          (ws.filteredPrs.length === 0 ? (
            <EmptyState icon={GitPullRequest} title="没有匹配的 Pull Request" description="调整筛选条件，或先同步仓库数据。" />
          ) : (
            ["reviewing", "needsOwner", "conflict", "done", "rejected"].map((key) => {
              const meta = prGroupMeta[key as keyof typeof prGroupMeta];
              const items = ws.filteredPrs.filter((pr) => prCategory(pr) === key);
              const groupKey = `pr-${key}`;
              return (
                <CategoryGroup
                  key={key}
                  label={meta.label}
                  color={meta.color}
                  count={items.length}
                  isCollapsed={ws.collapsedGroups[groupKey] ?? false}
                  onToggle={() => ws.toggleCategory(groupKey)}
                  items={items.map((pr) => ({
                    id: pr.id,
                    title: `#${pr.number} ${pr.title}`,
                    meta: pr.merged_at ? "merged" : pr.state,
                    detail: pr.body,
                    badges: [pr.author, pr.head_branch].filter(Boolean) as string[],
                    selected: ws.selectedWorkspaceItem?.type === "pr" && ws.selectedWorkspaceItem.id === pr.id,
                    onClick: () => ws.setSelectedWorkspaceItem({ type: "pr", id: pr.id })
                  }))}
                />
              );
            })
          ))}
        {tab === "CI" && (
          <div className="space-y-2">
            {ws.filteredRuns.length === 0 && <EmptyState icon={History} title="暂无 Workflow Run" description="同步仓库后会展示真实的 CI 运行记录。" />}
            {ws.filteredRuns.map((run) => (
              <button
                key={run.id}
                type="button"
                onClick={() => ws.setSelectedWorkspaceItem({ type: "ci", id: run.id })}
                className={cn(
                  "w-full rounded-md border px-3 py-2 text-left transition",
                  ws.selectedWorkspaceItem?.type === "ci" && ws.selectedWorkspaceItem.id === run.id
                    ? "border-brand/40 bg-brand-50"
                    : "border-border bg-surface hover:bg-sunken"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="line-clamp-2 text-xs font-medium text-foreground">{run.name}</span>
                  <Badge tone={run.conclusion === "failure" ? "danger" : run.conclusion === "success" ? "success" : "neutral"}>{run.conclusion || run.status}</Badge>
                </div>
                <div className="mt-1 text-2xs text-faint">{formatRelativeTime(run.updated_at ?? run.created_at)}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (tab === "团队") {
    return (
      <TeamWorkspace
        members={ws.teamMembers}
        draft={ws.memberDraft}
        onDraftChange={ws.setMemberDraft}
        onAddMember={() => void ws.addTeamMember()}
        onRemoveMember={(id) => void ws.removeTeamMember(id)}
      />
    );
  }

  if (tab === "记忆&知识库") {
    return (
      <MemoryHubWorkspace
        repoId={ws.selectedRepo?.id}
        notes={ws.memoryNotes}
        draft={ws.memoryDraft}
        knowledgeItems={ws.knowledgeItems}
        uploading={ws.uploadingKnowledge}
        onDraftChange={ws.setMemoryDraft}
        onAddNote={() => void ws.addMemoryNote()}
        onRemoveNote={(id) => void ws.removeMemoryNote(id)}
        onUploadFile={(file) => void ws.uploadKnowledgeFile(file)}
        onRemoveKnowledgeItem={(item) => void ws.removeKnowledgeItem(item)}
        onRefreshKnowledge={() => ws.selectedRepo && void ws.loadProjectKnowledge(ws.selectedRepo.id)}
      />
    );
  }

  if (tab === "技能&MCP") {
    return (
      <SkillMcpWorkspace
        runtime={ws.mcpRuntime}
        skills={ws.skills}
        selectedSkillName={ws.selectedSkillName}
        loading={ws.skillRuntimeLoading}
        error={ws.skillRuntimeError}
        onSelectSkill={ws.setSelectedSkillName}
        onRefresh={() => void ws.loadSkillRuntime()}
      />
    );
  }

  return (
    <KnowledgeGraphWorkspace
      graph={ws.selectedKnowledgeGraph ?? null}
      loading={ws.graphLoadingRepoId === ws.selectedRepo?.id}
      error={ws.graphError}
      query={ws.graphQuery}
      selectedNodeKey={ws.selectedGraphNodeKey}
      hiddenNodeTypes={ws.hiddenGraphNodeTypes}
      hiddenRelations={ws.hiddenGraphRelations}
      onQueryChange={ws.setGraphQuery}
      onSelectNode={ws.setSelectedGraphNodeKey}
      onToggleNodeType={(type) => ws.setHiddenGraphNodeTypes((items) => ({ ...items, [type]: !items[type] }))}
      onToggleRelation={(relation) => ws.setHiddenGraphRelations((items) => ({ ...items, [relation]: !items[relation] }))}
      onRefresh={() => ws.selectedRepo && void ws.loadKnowledgeGraph(ws.selectedRepo.id)}
      onRebuild={() => void ws.rebuildSelectedKnowledgeGraph()}
      onFocusNode={(node) => ws.selectedRepo && void ws.loadKnowledgeGraph(ws.selectedRepo.id, { type: node.type, id: node.id })}
      onOpenNode={onOpenGraphNode}
    />
  );
}

function TraceDetail({ message }: { message?: ChatMessage }) {
  const items = message?.traceItems ?? [];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-border px-3 py-2">
        <div className="text-xs font-semibold text-foreground">执行详情</div>
        <p className="mt-0.5 text-2xs leading-4 text-faint">展示本次 Agent 回复中的真实工具事件、Skill 激活与工作流任务结果。</p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin p-3">
        {!message || items.length === 0 ? (
          <EmptyState icon={History} title="暂无执行记录" description="发送一条消息后，工具调用和技能执行过程会显示在这里。" />
        ) : (
          <div className="space-y-2">
            {items.map((item) => (
              <div key={item.id} className={cn("rounded-md border p-2.5 text-xs leading-5", item.status === "error" ? "border-danger/25 bg-danger/5" : item.status === "running" ? "border-info/25 bg-info/5" : "border-border bg-surface")}>
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate font-medium text-foreground">{item.title}</span>
                  {item.status === "running" ? <LoaderCircle className="h-3.5 w-3.5 shrink-0 animate-spin text-info" /> : item.status === "error" ? <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-danger" /> : <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />}
                </div>
                {item.skillTitle && (
                  <div className="mt-1 flex flex-wrap items-center gap-1 text-2xs text-brand">
                    <BookOpen className="h-3 w-3" />
                    <span>{item.skillTitle}</span>
                    {item.skillVersion && <span>v{item.skillVersion}</span>}
                    {item.skillActivationMode && <span className="text-faint">· {item.skillActivationMode}</span>}
                  </div>
                )}
                {item.kind === "thinking" ? (
                  <div className="mt-1 text-muted"><Markdown content={item.content} /></div>
                ) : (
                  <div className="mt-1 max-h-64 overflow-y-auto whitespace-pre-wrap font-mono text-2xs leading-5 text-muted">{item.content}</div>
                )}
                {item.skillSteps && item.skillSteps.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {item.skillSteps.map((step, index) => (
                      <span key={step} className="rounded bg-sunken px-1 py-0.5 font-mono text-2xs text-faint">{index + 1}. {step}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* Local copies of the legacy classifier semantics, kept in the feature to
   avoid coupling the redesigned workspace to presentation helpers. */
function issueCategory(issue: { state: string; labels?: string[]; body?: string | null; assignees?: string[] }) {
  const labels = (issue.labels ?? []).map((label) => label.toLowerCase());
  const text = `${issue.body ?? ""}`.toLowerCase();
  if (labels.some((label) => ["rejected", "wontfix", "invalid", "duplicate"].includes(label)) || text.includes("reject")) return "rejected";
  if (labels.some((label) => ["accepted", "resolved", "done", "fixed"].includes(label))) return "accepted";
  if (issue.state === "closed") return "closed";
  if (labels.some((label) => ["decision", "needs-decision", "rfc", "proposal"].includes(label))) return "decision";
  if ((issue.assignees?.length ?? 0) === 0 && !issue.body) return "unanswered";
  if (labels.length === 0 && (issue.assignees?.length ?? 0) === 0) return "unanswered";
  return "discussing";
}

function prCategory(pr: { state: string; merged_at?: string | null; author?: string | null; title: string; body?: string | null; files?: Array<{ filename: string; patch?: string | null }> }) {
  const text = `${pr.title} ${pr.body ?? ""} ${(pr.files ?? []).map((file) => file.patch ?? file.filename).join(" ")}`.toLowerCase();
  if (pr.state === "closed" && !pr.merged_at) return "rejected";
  if (text.includes("conflict")) return "conflict";
  if (pr.merged_at) return "done";
  if (!pr.author) return "needsOwner";
  return "reviewing";
}

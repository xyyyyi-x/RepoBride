"use client";

import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  FolderGit2,
  FolderSearch,
  GitBranch,
  Github,
  HardDrive,
  LayoutGrid,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2
} from "lucide-react";
import { useMemo, useState } from "react";

import { useRepos } from "@/components/providers/repo-provider";
import {
  Badge,
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  Field,
  IconButton,
  InlineNotice,
  Input,
  PageBody,
  PageHeader,
  Segmented,
  Select,
  StatTile,
  TextArea
} from "@/components/ui";
import { apiDelete, apiPost } from "@/lib/api";
import { cn } from "@/lib/utils";

type RepoConnectResult = {
  repo_id: string;
  full_name: string;
  provider: string;
  api_base_url?: string | null;
  clone_url?: string | null;
  local_path?: string | null;
  checkout_mode?: string;
  default_branch?: string | null;
  connected: boolean;
  demo_mode: boolean;
  message: string;
  sync_status?: string;
  synced?: Record<string, number>;
};

type RepoSyncResult = {
  repo_id: string;
  status: string;
  synced: { issues: number; pull_requests: number; workflow_runs: number };
};

const providers = [
  { value: "github", label: "GitHub", hint: "支持公开仓库与 Personal Access Token。", supported: true },
  { value: "github_compatible", label: "GitHub-compatible", hint: "适用于 GitHub Enterprise、Gitea 或兼容 GitHub REST 的网关。", supported: true },
  { value: "gitlab", label: "GitLab", hint: "后端尚未实现 GitLab 同步适配。", supported: false },
  { value: "gitee", label: "Gitee", hint: "后端尚未实现 Gitee 同步适配。", supported: false }
] as const;

type Filter = "all" | "remote" | "local";

export default function ReposPage() {
  const router = useRouter();
  const { repos, selectedRepoId, setSelectedRepoId, refresh } = useRepos();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [connectOpen, setConnectOpen] = useState(false);
  const [source, setSource] = useState<"remote" | "local">("remote");
  const [provider, setProvider] = useState<string>("github");
  const [repoUrl, setRepoUrl] = useState("");
  const [localPath, setLocalPath] = useState("");
  const [cloneParentDir, setCloneParentDir] = useState("");
  const [apiBaseUrl, setApiBaseUrl] = useState("https://api.github.com");
  const [token, setToken] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const currentProvider = providers.find((item) => item.value === provider) ?? providers[0];
  const visibleRepos = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return repos.filter((repo) => {
      const matchesQuery =
        !normalized ||
        `${repo.full_name} ${repo.owner} ${repo.name} ${repo.description ?? ""}`.toLowerCase().includes(normalized);
      const matchesFilter =
        filter === "all" || (filter === "local" ? repo.checkout_mode === "local" : repo.checkout_mode !== "local");
      return matchesQuery && matchesFilter;
    });
  }, [filter, query, repos]);

  const syncedCount = repos.filter((repo) => repo.last_sync_at).length;
  const localCount = repos.filter((repo) => repo.checkout_mode === "local").length;

  async function connect() {
    if (!currentProvider.supported) return;
    if (source === "remote" && !repoUrl.trim()) {
      setError("请输入 GitHub 仓库地址或 owner/repo。");
      return;
    }
    if (source === "local" && !localPath.trim()) {
      setError("请输入本地 Git 仓库路径。");
      return;
    }
    setConnecting(true);
    setError(null);
    setNotice(null);
    try {
      const parsed = source === "remote" ? parseRepoInput(repoUrl) : null;
      if (source === "remote" && (!parsed?.owner || !parsed.repo)) {
        setError("无法解析仓库地址，请使用 https://github.com/owner/repo 或 owner/repo 格式。");
        setConnecting(false);
        return;
      }
      const result = await apiPost<RepoConnectResult>("/api/repos/connect", {
        owner: parsed?.owner,
        repo: parsed?.repo,
        local_path: source === "local" ? localPath.trim() : undefined,
        clone_parent_dir: source === "remote" && cloneParentDir.trim() ? cloneParentDir.trim() : undefined,
        provider,
        api_base_url: provider === "github" ? undefined : apiBaseUrl.trim(),
        token: token.trim() || undefined,
        demo_mode: false
      });
      await refresh();
      setSelectedRepoId(result.repo_id);
      const synced = result.synced ?? {};
      const counts =
        result.sync_status === "completed"
          ? `已同步 ${synced.issues ?? 0} 个 Issue、${synced.pull_requests ?? 0} 个 PR、${synced.workflow_runs ?? 0} 条 CI 记录。`
          : result.sync_status === "fallback"
            ? `已使用本地缓存模式连接。${result.message}`
            : result.message || "仓库已连接。";
      setNotice(`${result.full_name} 已接入。${counts}`);
      setConnectOpen(false);
      setRepoUrl("");
      setLocalPath("");
      setCloneParentDir("");
      setToken("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "连接仓库失败");
    } finally {
      setConnecting(false);
    }
  }

  async function sync(repoId: string) {
    setSyncingId(repoId);
    setError(null);
    setNotice(null);
    try {
      const result = await apiPost<RepoSyncResult>(`/api/repos/${repoId}/sync`, {
        sync_issues: true,
        sync_pull_requests: true,
        sync_workflow_runs: true,
        limit: 50
      });
      await refresh();
      setNotice(
        `同步完成：${result.synced.issues} 个 Issue、${result.synced.pull_requests} 个 PR、${result.synced.workflow_runs} 条 CI 记录。`
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "同步失败");
    } finally {
      setSyncingId(null);
    }
  }

  async function remove(repoId: string, fullName: string) {
    if (!window.confirm(`确定移除「${fullName}」吗？\n\n这会删除本系统保存的仓库数据、Issue、PR、CI、分析结果、会话与知识库关联。不会删除远程 Git 仓库。`)) {
      return;
    }
    setDeletingId(repoId);
    setError(null);
    try {
      await apiDelete(`/api/repos/${repoId}`);
      await refresh();
      setNotice(`已移除 ${fullName}。`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "移除仓库失败");
    } finally {
      setDeletingId(null);
    }
  }

  async function select(repoId: string) {
    setSelectedRepoId(repoId);
    try {
      await apiPost(`/api/repos/${repoId}/select`, {});
      setNotice("已切换当前查看仓库。");
    } catch {
      // Local selection still applies even if the backend preference write fails.
    }
  }

  function openWorkspace(repoId: string) {
    setSelectedRepoId(repoId);
    router.push("/");
  }

  return (
    <>
      <PageHeader
        eyebrow="WORKSPACE"
        title="仓库管理"
        description="接入 GitHub 或本地 Git 仓库，同步 Issue、PR 与 CI 数据，并为 Agent 提供代码上下文。"
        actions={
          <Button variant="primary" size="lg" onClick={() => setConnectOpen(true)}>
            <Plus className="h-4 w-4" /> 连接仓库
          </Button>
        }
      >
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <StatTile label="已连接仓库" value={repos.length} icon={FolderGit2} />
          <StatTile label="已完成同步" value={syncedCount} icon={CheckCircle2} tone="success" />
          <StatTile label="本地仓库" value={localCount} icon={HardDrive} />
          <StatTile label="当前工作区" value={repos.find((repo) => repo.id === selectedRepoId)?.name ?? "—"} icon={LayoutGrid} tone="brand" />
        </div>
      </PageHeader>

      <PageBody>
        <div className="space-y-4">
          {error && <ErrorState message={error} onRetry={() => setError(null)} />}
          {notice && <InlineNotice>{notice}</InlineNotice>}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索仓库名称、Owner 或描述" className="pl-8" />
            </div>
            <Segmented
              items={[
                { value: "all", label: "全部" },
                { value: "remote", label: "远程" },
                { value: "local", label: "本地" }
              ]}
              value={filter}
              onChange={setFilter}
            />
          </div>

          {visibleRepos.length === 0 ? (
            <EmptyState
              icon={FolderSearch}
              title={repos.length === 0 ? "还没有连接仓库" : "没有匹配的仓库"}
              description={
                repos.length === 0
                  ? "连接 GitHub 仓库或本地 Git 仓库后，RepoBride 会自动同步研发数据并建立代码上下文。"
                  : "调整搜索关键词或筛选条件。"
              }
              action={
                repos.length === 0 ? (
                  <Button variant="primary" onClick={() => setConnectOpen(true)}>
                    <Plus className="h-4 w-4" /> 连接第一个仓库
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-3 xl:grid-cols-2">
              {visibleRepos.map((repo) => {
                const active = repo.id === selectedRepoId;
                return (
                  <article
                    key={repo.id}
                    className={cn(
                      "rounded-lg border bg-surface p-4 transition",
                      active ? "border-brand/40 shadow-card" : "border-border hover:border-border-strong"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand">
                        <FolderGit2 className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h2 className="truncate text-sm font-semibold text-foreground">{repo.full_name}</h2>
                          {active && <Badge tone="brand">当前查看</Badge>}
                          <Badge tone="neutral">{repo.provider || "github"}</Badge>
                          {repo.checkout_mode === "local" && <Badge tone="warning">本地</Badge>}
                        </div>
                        <p className="mt-1 line-clamp-2 min-h-8 text-xs leading-5 text-muted">{repo.description || "暂无仓库描述"}</p>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-md bg-sunken/70 px-3 py-2 text-2xs text-muted sm:grid-cols-3">
                      <span className="inline-flex min-w-0 items-center gap-1 truncate">
                        <GitBranch className="h-3 w-3 shrink-0" /> {repo.default_branch || "main"}
                      </span>
                      <span className="truncate">{repo.last_sync_at ? `同步 ${new Date(repo.last_sync_at).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}` : "尚未同步"}</span>
                      <span className="truncate" title={repo.local_path ?? undefined}>{repo.local_path ? "本地路径已配置" : "托管检出"}</span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <Button size="sm" variant={active ? "subtle" : "secondary"} onClick={() => void select(repo.id)} disabled={active}>
                        {active ? "当前仓库" : "设为当前"}
                      </Button>
                      <Button size="sm" variant="primary" onClick={() => openWorkspace(repo.id)}>
                        打开工作台 <ArrowRight className="h-3 w-3" />
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => void sync(repo.id)} disabled={syncingId === repo.id}>
                        <RefreshCw className={cn("h-3 w-3", syncingId === repo.id && "animate-spin")} />
                        {syncingId === repo.id ? "同步中" : "同步"}
                      </Button>
                      <Button size="sm" variant="danger" className="ml-auto" onClick={() => void remove(repo.id, repo.full_name)} disabled={deletingId === repo.id}>
                        <Trash2 className="h-3 w-3" /> {deletingId === repo.id ? "移除中" : "移除"}
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <section className="grid gap-3 rounded-lg border border-border bg-surface p-4 md:grid-cols-3">
            <InfoItem icon={ShieldCheck} title="连接后自动同步" text="仓库校验通过后，后端会立即调度一次后台同步。" />
            <InfoItem icon={RefreshCw} title="定时同步兜底" text="后端会按配置周期刷新已连接仓库，默认 5 分钟一次。" />
            <InfoItem icon={Github} title="Webhook 实时触发" text="Webhook 地址由后端 API 提供，不会在前端暴露任何 Token。" />
          </section>
        </div>
      </PageBody>

      <Drawer
        open={connectOpen}
        onClose={() => {
          if (!connecting) setConnectOpen(false);
        }}
        title="连接仓库"
        description="连接后会同步仓库研发数据。Token 仅提交给本地后端，不会保存在浏览器。"
        width="max-w-2xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConnectOpen(false)} disabled={connecting}>
              取消
            </Button>
            <Button variant="primary" onClick={() => void connect()} disabled={connecting || !currentProvider.supported}>
              {connecting ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {connecting ? "连接并同步中…" : "连接并同步"}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <Segmented
            className="w-full [&>button]:flex-1"
            items={[
              { value: "remote", label: "GitHub 地址" },
              { value: "local", label: "本地仓库" }
            ]}
            value={source}
            onChange={(value) => {
              setSource(value);
              setError(null);
            }}
          />

          <div className="grid gap-2 sm:grid-cols-2">
            {providers.map((item) => {
              const active = provider === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => {
                    setProvider(item.value);
                    if (item.value === "github") setApiBaseUrl("https://api.github.com");
                    if (item.value === "github_compatible") setApiBaseUrl("https://api.example.com");
                    if (item.value === "gitlab") setApiBaseUrl("https://gitlab.com/api/v4");
                    if (item.value === "gitee") setApiBaseUrl("https://gitee.com/api/v5");
                  }}
                  className={cn(
                    "rounded-md border px-3 py-2.5 text-left transition",
                    active ? "border-brand/50 bg-brand-50" : "border-border bg-surface hover:bg-sunken"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">{item.label}</span>
                    <Badge tone={item.supported ? "success" : "warning"}>{item.supported ? "支持" : "未支持"}</Badge>
                  </div>
                  <p className="mt-1 text-2xs leading-4 text-muted">{item.hint}</p>
                </button>
              );
            })}
          </div>

          {source === "remote" ? (
            <div className="grid gap-3">
              <Field label="仓库地址" hint="必填">
                <Input
                  value={repoUrl}
                  onChange={(event) => setRepoUrl(event.target.value)}
                  placeholder="https://github.com/owner/repo 或 owner/repo"
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void connect();
                  }}
                />
              </Field>
              <Field label="API Base URL" hint={provider === "github" ? "GitHub 官方 API" : "自定义网关"}>
                <Input value={apiBaseUrl} disabled={provider === "github"} onChange={(event) => setApiBaseUrl(event.target.value)} />
              </Field>
              <Field label="Access Token" hint="可选，私有仓库必填">
                <Input type="password" autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} placeholder="token 仅用于本次后端连接，不会写入前端存储" />
              </Field>
              <Field label="下载父目录" hint="可选">
                <Input value={cloneParentDir} onChange={(event) => setCloneParentDir(event.target.value)} placeholder="例如 D:\\code\\repos，留空使用后端默认缓存目录" />
              </Field>
            </div>
          ) : (
            <div className="grid gap-3">
              <Field label="本地仓库路径" hint="必须已配置 origin">
                <TextArea value={localPath} onChange={(event) => setLocalPath(event.target.value)} placeholder="例如 D:\\code\\my-repo" />
              </Field>
              <div className="rounded-md border border-border bg-sunken/60 px-3 py-2 text-2xs leading-5 text-muted">
                本地接入不会上传代码内容；后端只在本地路径读取代码并建立索引，用于 Agent 工作区工具。
              </div>
            </div>
          )}

          {!currentProvider.supported && (
            <InlineNotice tone="warning">
              {currentProvider.label} 尚未实现真实 API 同步，当前无法连接。请选择 GitHub 或 GitHub-compatible。
            </InlineNotice>
          )}
          {error && <InlineNotice tone="danger">{error}</InlineNotice>}

          <div className="rounded-md border border-border bg-sunken/50 px-3 py-2.5 text-2xs leading-5 text-muted">
            连接成功后会同步 Issue、PR、Workflow Run 与代码索引。同步失败时会直接显示后端返回的真实原因，不会伪造连接状态。
          </div>
        </div>
      </Drawer>
    </>
  );
}

function InfoItem({ icon: Icon, title, text }: { icon: typeof ShieldCheck; title: string; text: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sunken text-muted">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div>
        <div className="text-xs font-semibold text-foreground">{title}</div>
        <p className="mt-0.5 text-2xs leading-4 text-muted">{text}</p>
      </div>
    </div>
  );
}

function parseRepoInput(value: string): { owner: string; repo: string } {
  const input = value.trim();
  let path = input;
  const ssh = input.match(/^git@[^:]+:(.+)$/);
  if (ssh) {
    path = ssh[1];
  } else {
    try {
      path = new URL(input).pathname;
    } catch {
      path = input;
    }
  }
  const parts = path.replace(/^\/+/, "").split("/").filter(Boolean);
  if (parts.length < 2) return { owner: parts[0] ?? "", repo: "" };
  return { owner: parts[0], repo: parts[1].replace(/\.git$/i, "") };
}

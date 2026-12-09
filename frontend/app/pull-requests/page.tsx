"use client";

import { useRouter } from "next/navigation";
import {
  Bot,
  CheckCircle2,
  FileCode2,
  GitBranch,
  GitMerge,
  GitPullRequest,
  GitPullRequestDraft,
  LoaderCircle,
  RefreshCw,
  Search,
  Sparkles,
  UserRound
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useRepos } from "@/components/providers/repo-provider";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  Markdown,
  PageHeader,
  Panel,
  Segmented,
  StatTile,
  StatusDot,
  Tabs,
  cn
} from "@/components/ui";
import { AnalysisTrace, BulletSection, ConfidenceBadge } from "@/components/domain/analysis";
import { FileDiffCard } from "@/components/domain/diff-view";
import { useAnalysisStream } from "@/features/analysis/use-analysis-stream";
import type { PRAnalysisResult, PullRequest } from "@/features/agent/types";
import { apiGet } from "@/lib/api";
import { conclusionTone, prTone } from "@/lib/status";
import { formatRelativeTime } from "@/lib/utils";

type Filter = "all" | "open" | "merged" | "closed";
type DetailTab = "overview" | "files" | "analysis";

export default function PullRequestsPage() {
  const router = useRouter();
  const { selectedRepo, setSelectedRepoId } = useRepos();
  const [prs, setPrs] = useState<PullRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState("");
  const [tab, setTab] = useState<DetailTab>("overview");
  const [fileQuery, setFileQuery] = useState("");
  const analysis = useAnalysisStream<PRAnalysisResult>();

  const repoId = selectedRepo?.id;

  async function load() {
    if (!repoId) {
      setPrs([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const items = await apiGet<PullRequest[]>(`/api/repos/${repoId}/pull-requests`);
      setPrs(items);
      setSelectedId((current) => (items.some((item) => item.id === current) ? current : items[0]?.id ?? ""));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "读取 Pull Request 失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    analysis.reset();
    setSelectedId("");
    setTab("overview");
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoId]);

  useEffect(() => {
    analysis.reset();
    setTab("overview");
    setFileQuery("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return prs.filter((pr) => {
      const merged = Boolean(pr.merged_at);
      const matchesFilter = filter === "all" || (filter === "merged" ? merged : filter === "open" ? pr.state === "open" && !merged : pr.state === "closed" && !merged);
      const matchesQuery =
        !normalized ||
        `${pr.number} ${pr.title} ${pr.body ?? ""} ${pr.author ?? ""} ${pr.head_branch ?? ""} ${(pr.files ?? []).map((file) => file.filename).join(" ")}`
          .toLowerCase()
          .includes(normalized);
      return matchesFilter && matchesQuery;
    });
  }, [filter, prs, query]);

  const selected = prs.find((pr) => pr.id === selectedId) ?? null;
  const openCount = prs.filter((pr) => pr.state === "open" && !pr.merged_at).length;
  const mergedCount = prs.filter((pr) => pr.merged_at).length;
  const additions = selected?.files?.reduce((sum, file) => sum + file.additions, 0) ?? 0;
  const deletions = selected?.files?.reduce((sum, file) => sum + file.deletions, 0) ?? 0;
  const visibleFiles = (selected?.files ?? []).filter((file) => !fileQuery.trim() || file.filename.toLowerCase().includes(fileQuery.trim().toLowerCase()));

  function analyzeSelected() {
    if (!selected) return;
    setTab("analysis");
    void analysis.run(`/api/pull-requests/${selected.id}/analyze/stream`, `准备审查 PR #${selected.number}，将流式展示 Review 计划、diff 检查与合入判断。`);
  }

  function openInWorkspace() {
    if (!repoId) return;
    setSelectedRepoId(repoId);
    router.push("/");
  }

  return (
    <>
      <PageHeader
        eyebrow="DEVELOPMENT COLLABORATION"
        title="PR 审查"
        description="读取真实 changed files 与 diff，生成 PR 摘要、风险点、阻塞项、Review checklist 与测试建议。"
        actions={
          <>
            <Button variant="secondary" size="lg" onClick={() => void load()} disabled={!repoId || loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> 刷新
            </Button>
            <Button variant="primary" size="lg" onClick={analyzeSelected} disabled={!selected || analysis.running}>
              {analysis.running ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {analysis.running ? "审查中…" : "运行 PR Agent"}
            </Button>
          </>
        }
      >
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <StatTile label="Pull Requests" value={prs.length} icon={GitPullRequest} />
          <StatTile label="待审查" value={openCount} icon={GitPullRequestDraft} tone="success" />
          <StatTile label="已合并" value={mergedCount} icon={GitMerge} tone="brand" />
          <StatTile label="当前变更" value={selected ? `+${additions} / -${deletions}` : "—"} icon={FileCode2} />
        </div>
      </PageHeader>

      <div className="grid min-h-0 flex-1 overflow-y-auto scroll-thin lg:grid-cols-[360px_minmax(0,1fr)] lg:overflow-hidden">
        <aside className="border-b border-border bg-surface lg:flex lg:min-h-0 lg:flex-col lg:border-b-0 lg:border-r">
          <div className="grid gap-2 border-b border-border p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索标题、作者、分支或文件" className="pl-8" />
            </div>
            <Segmented
              className="w-full [&>button]:flex-1"
              items={[
                { value: "all", label: "全部" },
                { value: "open", label: "Open" },
                { value: "merged", label: "Merged" },
                { value: "closed", label: "Closed" }
              ]}
              value={filter}
              onChange={setFilter}
            />
            <div className="flex items-center justify-between text-2xs text-faint">
              <span>{filtered.length} 个 PR</span>
              {selectedRepo && <span className="truncate">{selectedRepo.full_name}</span>}
            </div>
          </div>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto scroll-thin p-2">
            {loading && prs.length === 0 && (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted">
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> 正在读取 Pull Request…
              </div>
            )}
            {filtered.map((pr) => (
              <button
                key={pr.id}
                type="button"
                onClick={() => setSelectedId(pr.id)}
                className={cn(
                  "w-full rounded-md border px-2.5 py-2 text-left transition",
                  selectedId === pr.id ? "border-brand/40 bg-brand-50" : "border-transparent hover:border-border hover:bg-sunken"
                )}
              >
                <div className="flex items-start gap-2">
                  <StatusDot tone={prTone(pr.state, pr.merged_at)} />
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-xs font-medium leading-5 text-foreground">
                      <span className="mr-1 font-mono text-2xs text-faint">#{pr.number}</span>
                      {pr.title}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-2xs text-faint">
                      <span className="truncate">{pr.author || "未知作者"}</span>
                      <span>·</span>
                      <span>{pr.files?.length ?? 0} files</span>
                      <span>·</span>
                      <span>{formatRelativeTime(pr.updated_at ?? pr.created_at)}</span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
            {!loading && filtered.length === 0 && (
              <div className="px-3 py-10 text-center text-xs leading-5 text-faint">
                {prs.length === 0 ? "当前仓库还没有同步 Pull Request。" : "没有匹配的 Pull Request。"}
              </div>
            )}
          </div>
        </aside>

        <main className="min-h-0 overflow-y-auto scroll-thin p-4 lg:p-5">
          {error ? (
            <ErrorState message={error} onRetry={() => void load()} />
          ) : !selectedRepo ? (
            <EmptyState icon={GitPullRequest} title="未选择仓库" description="选择一个仓库后再查看 Pull Request。" />
          ) : !selected ? (
            <EmptyState icon={GitPullRequest} title={loading ? "正在读取 Pull Request" : "选择一个 PR"} description={loading ? "正在加载仓库数据。" : "从左侧列表选择 PR，查看 diff 并运行审查 Agent。"} />
          ) : (
            <div className="mx-auto max-w-5xl space-y-4">
              <Panel>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={prTone(selected.state, selected.merged_at)} dot>{selected.merged_at ? "merged" : selected.state}</Badge>
                      <span className="font-mono text-2xs text-faint">#{selected.number}</span>
                    </div>
                    <h2 className="mt-2 text-lg font-semibold leading-6 text-foreground">{selected.title}</h2>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-2xs text-muted">
                      <span className="inline-flex items-center gap-1"><UserRound className="h-3 w-3" /> {selected.author || "未知作者"}</span>
                      <span className="inline-flex items-center gap-1"><GitBranch className="h-3 w-3" /> {selected.head_branch || "?"} → {selected.base_branch || "main"}</span>
                      <span>{selected.files?.length ?? 0} 个文件</span>
                      <span className="text-success">+{additions}</span>
                      <span className="text-danger">-{deletions}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <Button size="sm" variant="secondary" onClick={openInWorkspace}>
                      <Bot className="h-3.5 w-3.5" /> 在工作台讨论
                    </Button>
                    <Button size="sm" variant="primary" onClick={analyzeSelected} disabled={analysis.running}>
                      {analysis.running ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                      {analysis.running ? "审查中" : analysis.result ? "重新审查" : "Agent 审查"}
                    </Button>
                  </div>
                </div>
              </Panel>

              <Tabs
                items={[
                  { value: "overview", label: "概览" },
                  { value: "files", label: "文件变更", count: selected.files?.length ?? 0, icon: FileCode2 },
                  { value: "analysis", label: "Agent 审查", icon: Sparkles }
                ]}
                value={tab}
                onChange={setTab}
                className="border-b border-border pb-1"
              />

              {tab === "overview" && (
                <div className="space-y-3">
                  <Panel>
                    <h3 className="text-xs font-semibold text-foreground">PR 描述</h3>
                    <div className="mt-2">
                      {selected.body ? <Markdown content={selected.body} /> : <p className="text-xs text-faint">该 PR 没有描述。</p>}
                    </div>
                  </Panel>
                  <Panel>
                    <h3 className="text-xs font-semibold text-foreground">变更文件</h3>
                    <div className="mt-2 divide-y divide-border">
                      {(selected.files ?? []).map((file) => (
                        <button key={file.id} type="button" onClick={() => setTab("files")} className="flex w-full items-center gap-2 py-2 text-left">
                          <FileCode2 className="h-3.5 w-3.5 text-muted" />
                          <span className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">{file.filename}</span>
                          <Badge tone="neutral">{file.status}</Badge>
                          <span className="text-2xs text-success">+{file.additions}</span>
                          <span className="text-2xs text-danger">-{file.deletions}</span>
                        </button>
                      ))}
                      {(selected.files ?? []).length === 0 && <p className="text-xs text-faint">没有变更文件记录。</p>}
                    </div>
                  </Panel>
                </div>
              )}

              {tab === "files" && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="relative w-full max-w-xs">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
                      <Input value={fileQuery} onChange={(event) => setFileQuery(event.target.value)} placeholder="过滤文件路径" className="pl-8" />
                    </div>
                    <span className="text-2xs text-faint">共 {visibleFiles.length} 个文件 · diff 可横向滚动</span>
                  </div>
                  {visibleFiles.map((file, index) => (
                    <FileDiffCard
                      key={file.id}
                      filename={file.filename}
                      status={file.status}
                      additions={file.additions}
                      deletions={file.deletions}
                      patch={file.patch}
                      defaultOpen={index === 0}
                    />
                  ))}
                  {visibleFiles.length === 0 && <EmptyState icon={FileCode2} title="没有匹配的文件" description="调整文件路径筛选条件。" />}
                </div>
              )}

              {tab === "analysis" && (
                <div className="space-y-3">
                  {analysis.error && <ErrorState message={analysis.error} onRetry={analyzeSelected} />}
                  {analysis.result ? (
                    <PRAnalysisResultView result={analysis.result} />
                  ) : analysis.running ? (
                    <Panel>
                      <div className="flex items-center gap-2 text-xs text-muted">
                        <LoaderCircle className="h-4 w-4 animate-spin text-brand" /> PR Agent 正在制定审查计划并检查 diff、代码、CI 与评论…
                      </div>
                    </Panel>
                  ) : (
                    <Panel className="border-dashed">
                      <div className="flex flex-col items-center py-8 text-center">
                        <Sparkles className="h-6 w-6 text-brand" />
                        <h3 className="mt-2 text-sm font-semibold text-foreground">尚未运行 PR 审查</h3>
                        <p className="mt-1 max-w-md text-xs leading-5 text-muted">运行 Agent 后会展示合入建议、风险点、阻塞项、Review checklist 与测试建议。</p>
                        <Button variant="primary" className="mt-3" onClick={analyzeSelected}>
                          <Sparkles className="h-3.5 w-3.5" /> 运行 PR Agent
                        </Button>
                      </div>
                    </Panel>
                  )}
                  <AnalysisTrace items={analysis.traceItems} running={analysis.running} />
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </>
  );
}

function PRAnalysisResultView({ result }: { result: PRAnalysisResult }) {
  return (
    <div className="space-y-3">
      <Panel className="border-brand/20 bg-brand-50/40">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={conclusionTone(result.merge_recommendation)}>{result.merge_recommendation}</Badge>
          <Badge tone="neutral">风险点 {(result.risk_points ?? []).length}</Badge>
          <Badge tone={(result.blocking_issues ?? []).length ? "danger" : "success"}>阻塞项 {(result.blocking_issues ?? []).length}</Badge>
          <ConfidenceBadge value={result.confidence} />
        </div>
        <p className="mt-2.5 text-sm leading-6 text-foreground">{result.recommendation_reason || result.summary}</p>
      </Panel>

      <div className="grid gap-3 md:grid-cols-2">
        <BulletSection title="Review 计划" items={result.plan ?? []} emptyLabel="暂无计划记录。" />
        <BulletSection title="已执行步骤" items={result.executed_steps ?? []} emptyLabel="暂无执行记录。" />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <BulletSection title="关键变更" items={result.key_changes ?? []} emptyLabel="暂无关键变更摘要。" />
        <BulletSection title="风险点" items={result.risk_points ?? []} emptyLabel="暂无明显风险点。" tone="warn" />
        <BulletSection title="阻塞项" items={result.blocking_issues ?? []} emptyLabel="暂无阻塞项。" tone="danger" />
        <BulletSection title="需要重点关注的文件" items={result.files_need_attention ?? []} emptyLabel="暂无重点文件。" />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <BulletSection title="Review checklist" items={result.review_checklist ?? []} emptyLabel="暂无 checklist。" />
        <BulletSection title="测试建议" items={result.test_suggestions ?? []} emptyLabel="暂无测试建议。" />
      </div>

      {(result.review_comments ?? []).length > 0 && (
        <Panel>
          <h3 className="text-xs font-semibold text-foreground">Review comments 摘要</h3>
          <div className="mt-2">
            <BulletSection items={result.review_comments ?? []} emptyLabel="暂无 review comments。" />
          </div>
        </Panel>
      )}
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  CircleDot,
  Copy,
  ExternalLink,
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
  cn
} from "@/components/ui";
import { AnalysisTrace, BulletSection, ConfidenceBadge } from "@/components/domain/analysis";
import { useAnalysisStream } from "@/features/analysis/use-analysis-stream";
import type { Issue, IssueAnalysisResult } from "@/features/agent/types";
import { apiGet } from "@/lib/api";
import { conclusionTone, issueTone, priorityTone } from "@/lib/status";
import { formatRelativeTime } from "@/lib/utils";

type StateFilter = "all" | "open" | "closed";

export default function IssuesPage() {
  const router = useRouter();
  const { selectedRepo, setSelectedRepoId } = useRepos();
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState<StateFilter>("all");
  const [selectedId, setSelectedId] = useState("");
  const analysis = useAnalysisStream<IssueAnalysisResult>();

  const repoId = selectedRepo?.id;

  async function load() {
    if (!repoId) {
      setIssues([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const items = await apiGet<Issue[]>(`/api/repos/${repoId}/issues`);
      setIssues(items);
      setSelectedId((current) => (items.some((item) => item.id === current) ? current : items[0]?.id ?? ""));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "读取 Issue 失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    analysis.reset();
    setSelectedId("");
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoId]);

  useEffect(() => {
    analysis.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return issues.filter((issue) => {
      const matchesQuery =
        !normalized ||
        `${issue.number} ${issue.title} ${issue.body ?? ""} ${(issue.labels ?? []).join(" ")}`.toLowerCase().includes(normalized);
      const matchesState = stateFilter === "all" || issue.state === stateFilter;
      return matchesQuery && matchesState;
    });
  }, [issues, query, stateFilter]);

  const selected = issues.find((issue) => issue.id === selectedId) ?? null;
  const openCount = issues.filter((issue) => issue.state === "open").length;
  const closedCount = issues.filter((issue) => issue.state === "closed").length;
  const unassigned = issues.filter((issue) => !(issue.assignees?.length)).length;

  function analyzeSelected() {
    if (!selected) return;
    void analysis.run(`/api/issues/${selected.id}/analyze/stream`, `准备分析 Issue #${selected.number}，将流式展示真实的检索与推理过程。`);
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
        title="Issue 分析"
        description="对仓库 Issue 做分类、优先级与复杂度判断，生成负责人建议、证据、重复候选与下一步行动。"
        actions={
          <>
            <Button variant="secondary" size="lg" onClick={() => void load()} disabled={!repoId || loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> 刷新
            </Button>
            <Button variant="primary" size="lg" onClick={analyzeSelected} disabled={!selected || analysis.running}>
              {analysis.running ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {analysis.running ? "分析中…" : "运行 Issue Agent"}
            </Button>
          </>
        }
      >
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <StatTile label="Issue 总数" value={issues.length} icon={CircleDot} />
          <StatTile label="Open" value={openCount} icon={CircleDot} tone="success" />
          <StatTile label="未分配" value={unassigned} icon={UserRound} tone="warning" />
          <StatTile label="Closed" value={closedCount} icon={CheckCircle2} />
        </div>
      </PageHeader>

      <div className="grid min-h-0 flex-1 overflow-y-auto scroll-thin lg:grid-cols-[360px_minmax(0,1fr)] lg:overflow-hidden">
        <aside className="border-b border-border bg-surface lg:flex lg:min-h-0 lg:flex-col lg:border-b-0 lg:border-r">
          <div className="grid gap-2 border-b border-border p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索标题、正文或标签" className="pl-8" />
            </div>
            <Segmented
              className="w-full [&>button]:flex-1"
              items={[
                { value: "all", label: "全部" },
                { value: "open", label: "Open" },
                { value: "closed", label: "Closed" }
              ]}
              value={stateFilter}
              onChange={setStateFilter}
            />
            <div className="flex items-center justify-between text-2xs text-faint">
              <span>{filtered.length} 个 Issue</span>
              {selectedRepo && <span className="truncate">{selectedRepo.full_name}</span>}
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto scroll-thin p-2 lg:max-h-none">
            {loading && issues.length === 0 && (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted">
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> 正在读取 Issue…
              </div>
            )}
            {filtered.map((issue) => (
              <button
                key={issue.id}
                type="button"
                onClick={() => setSelectedId(issue.id)}
                className={cn(
                  "w-full rounded-md border px-2.5 py-2 text-left transition",
                  selectedId === issue.id ? "border-brand/40 bg-brand-50" : "border-transparent hover:border-border hover:bg-sunken"
                )}
              >
                <div className="flex items-start gap-2">
                  <StatusDot tone={issueTone(issue.state)} />
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-xs font-medium leading-5 text-foreground">
                      <span className="mr-1 font-mono text-2xs text-faint">#{issue.number}</span>
                      {issue.title}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {(issue.labels ?? []).slice(0, 2).map((label) => (
                        <Badge key={label} tone="neutral">{label}</Badge>
                      ))}
                      <span className="text-2xs text-faint">{formatRelativeTime(issue.updated_at ?? issue.created_at)}</span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
            {!loading && filtered.length === 0 && (
              <div className="px-3 py-10 text-center text-xs leading-5 text-faint">
                {issues.length === 0 ? "当前仓库还没有同步 Issue。" : "没有匹配的 Issue。"}
              </div>
            )}
          </div>
        </aside>

        <main className="min-h-0 overflow-y-auto scroll-thin p-4 lg:p-5">
          {error ? (
            <ErrorState message={error} onRetry={() => void load()} />
          ) : !selectedRepo ? (
            <EmptyState icon={CircleDot} title="未选择仓库" description="在顶部或仓库管理页选择一个仓库后再查看 Issue。" />
          ) : !selected ? (
            <EmptyState icon={CircleDot} title={loading ? "正在读取 Issue" : "选择一个 Issue"} description={loading ? "正在加载仓库数据。" : "从左侧列表选择一个 Issue 查看详情并运行 Agent 分析。"} />
          ) : (
            <div className="mx-auto max-w-4xl space-y-4">
              <Panel>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={issueTone(selected.state)} dot>{selected.state}</Badge>
                      <span className="font-mono text-2xs text-faint">#{selected.number}</span>
                      {(selected.labels ?? []).map((label) => (
                        <Badge key={label} tone="neutral">{label}</Badge>
                      ))}
                    </div>
                    <h2 className="mt-2 text-lg font-semibold leading-6 text-foreground">{selected.title}</h2>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-2xs text-muted">
                      <span className="inline-flex items-center gap-1"><UserRound className="h-3 w-3" /> {selected.author || "未知作者"}</span>
                      <span>负责人：{selected.assignees?.join(", ") || "未分配"}</span>
                      <span>更新于 {formatRelativeTime(selected.updated_at ?? selected.created_at)}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <Button size="sm" variant="secondary" onClick={openInWorkspace}>
                      <Bot className="h-3.5 w-3.5" /> 在工作台讨论
                    </Button>
                    <Button size="sm" variant="primary" onClick={analyzeSelected} disabled={analysis.running}>
                      {analysis.running ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                      {analysis.running ? "分析中" : analysis.result ? "重新分析" : "Agent 分析"}
                    </Button>
                  </div>
                </div>
              </Panel>

              <Panel>
                <h3 className="text-xs font-semibold text-foreground">Issue 描述</h3>
                <div className="mt-2">
                  {selected.body ? <Markdown content={selected.body} /> : <p className="text-xs text-faint">该 Issue 没有正文。</p>}
                </div>
              </Panel>

              {analysis.error && <ErrorState message={analysis.error} onRetry={analyzeSelected} />}

              {analysis.result ? (
                <IssueAnalysisResultView result={analysis.result} />
              ) : analysis.running ? (
                <Panel>
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <LoaderCircle className="h-4 w-4 animate-spin text-brand" /> Issue Agent 正在检索 Issue、相似历史、代码与项目知识…
                  </div>
                </Panel>
              ) : (
                <Panel className="border-dashed">
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <Sparkles className="h-4 w-4 text-brand" /> 运行 Agent 分析后，这里会展示结论、证据与行动项。
                  </div>
                </Panel>
              )}

              <AnalysisTrace items={analysis.traceItems} running={analysis.running} />
            </div>
          )}
        </main>
      </div>
    </>
  );
}

function IssueAnalysisResultView({ result }: { result: IssueAnalysisResult }) {
  return (
    <div className="space-y-3">
      <Panel className="border-brand/20 bg-brand-50/40">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={conclusionTone(result.conclusion)}>{result.conclusion}</Badge>
          <Badge tone={priorityTone(result.priority)}>优先级 {result.priority}</Badge>
          <Badge tone="neutral">复杂度 {result.complexity}</Badge>
          <Badge tone="neutral">分类 {result.category}</Badge>
          <ConfidenceBadge value={result.confidence} />
        </div>
        <p className="mt-2.5 text-sm leading-6 text-foreground">{result.conclusion_reason || result.summary}</p>
      </Panel>

      <div className="grid gap-3 md:grid-cols-2">
        <Panel>
          <h3 className="flex items-center gap-1.5 text-xs font-semibold text-foreground"><UserRound className="h-3.5 w-3.5 text-brand" /> 建议负责人</h3>
          <div className="mt-2 text-sm font-medium text-foreground">{result.suggested_owner || "暂无建议"}</div>
          <p className="mt-1 text-xs leading-5 text-muted">{result.owner_reason || "暂无负责人判断依据。"}</p>
        </Panel>
        <Panel>
          <h3 className="flex items-center gap-1.5 text-xs font-semibold text-foreground"><Copy className="h-3.5 w-3.5 text-brand" /> 重复 Issue 候选</h3>
          <div className="mt-2 space-y-1.5">
            {(result.duplicate_candidates ?? []).length === 0 && <p className="text-xs text-faint">没有发现明显的重复候选。</p>}
            {(result.duplicate_candidates ?? []).map((candidate) => (
              <div key={candidate.issue_id} className="flex items-center justify-between gap-2 rounded bg-sunken px-2 py-1.5 text-xs">
                <span className="truncate text-muted">{candidate.title}</span>
                <Badge tone="warning">{Math.round(candidate.score * 100)}%</Badge>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel>
        <h3 className="text-xs font-semibold text-foreground">证据链</h3>
        <div className="mt-2 space-y-2">
          {(result.evidence ?? []).length === 0 && <p className="text-xs text-faint">本次分析没有返回可展示的证据。</p>}
          {(result.evidence ?? []).map((item, index) => (
            <div key={`${item.source_type}-${index}`} className="rounded-md border border-border bg-sunken/50 px-3 py-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="neutral" mono>{item.source_type}</Badge>
                <span className="text-xs font-medium text-foreground">{item.title}</span>
                {typeof item.confidence === "number" && <span className="text-2xs text-faint">{Math.round(item.confidence * 100)}%</span>}
                {item.reference && <span className="ml-auto inline-flex items-center gap-1 text-2xs text-brand"><ExternalLink className="h-3 w-3" />{item.reference.slice(0, 40)}</span>}
              </div>
              <p className="mt-1 text-xs leading-5 text-muted">{item.snippet}</p>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid gap-3 md:grid-cols-2">
        <BulletSection title="下一步 checklist" items={result.checklist ?? []} emptyLabel="暂无 checklist。" />
        <BulletSection title="行动项" items={result.action_items ?? []} emptyLabel="暂无行动项。" />
      </div>

      {(result.drafts?.clarification_comment || result.drafts?.task_breakdown) && (
        <Panel>
          <h3 className="text-xs font-semibold text-foreground">可选草稿</h3>
          {result.drafts?.clarification_comment && (
            <div className="mt-2 rounded-md border border-border bg-sunken/40 p-3">
              <div className="mb-1 text-2xs font-semibold uppercase tracking-wide text-faint">澄清评论</div>
              <Markdown content={result.drafts.clarification_comment} />
            </div>
          )}
          {result.drafts?.task_breakdown && (
            <div className="mt-2 rounded-md border border-border bg-sunken/40 p-3">
              <div className="mb-1 text-2xs font-semibold uppercase tracking-wide text-faint">任务拆分</div>
              <Markdown content={result.drafts.task_breakdown} />
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}

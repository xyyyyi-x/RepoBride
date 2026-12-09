"use client";

import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock3,
  ExternalLink,
  LoaderCircle,
  PlaySquare,
  RefreshCw,
  Search,
  Sparkles,
  Terminal,
  XCircle
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useRepos } from "@/components/providers/repo-provider";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Panel,
  Segmented,
  StatTile,
  Tabs,
  cn
} from "@/components/ui";
import { AnalysisTrace, BulletSection, ConfidenceBadge } from "@/components/domain/analysis";
import { useAnalysisStream } from "@/features/analysis/use-analysis-stream";
import type { CIAnalysisResult } from "@/features/agent/types";
import { apiGet } from "@/lib/api";
import { ciTone } from "@/lib/status";
import { formatRelativeTime } from "@/lib/utils";

type WorkflowJob = {
  name?: string;
  status?: string;
  conclusion?: string | null;
  steps?: Array<{ name?: string; status?: string; conclusion?: string | null }>;
};

type WorkflowRun = {
  id: string;
  name: string;
  status: string;
  conclusion?: string | null;
  html_url?: string | null;
  logs_text?: string | null;
  jobs?: WorkflowJob[];
  created_at?: string | null;
  updated_at?: string | null;
};

type Filter = "all" | "failure" | "success";
type DetailTab = "overview" | "logs" | "analysis";

export default function CIPage() {
  const router = useRouter();
  const { selectedRepo, setSelectedRepoId } = useRepos();
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState("");
  const [tab, setTab] = useState<DetailTab>("overview");
  const [errorsOnly, setErrorsOnly] = useState(false);
  const analysis = useAnalysisStream<CIAnalysisResult>();

  const repoId = selectedRepo?.id;

  async function load() {
    if (!repoId) {
      setRuns([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const items = await apiGet<WorkflowRun[]>(`/api/repos/${repoId}/workflow-runs`);
      setRuns(items);
      setSelectedId((current) => {
        if (items.some((item) => item.id === current)) return current;
        return (items.find((item) => item.conclusion === "failure") ?? items[0])?.id ?? "";
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "读取 Workflow Run 失败");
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
    setErrorsOnly(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return runs.filter((run) => {
      const matchesFilter = filter === "all" || (filter === "failure" ? run.conclusion === "failure" : run.conclusion === "success");
      const matchesQuery = !normalized || `${run.name} ${run.status} ${run.conclusion ?? ""} ${run.logs_text ?? ""}`.toLowerCase().includes(normalized);
      return matchesFilter && matchesQuery;
    });
  }, [filter, query, runs]);

  const selected = runs.find((run) => run.id === selectedId) ?? null;
  const failedCount = runs.filter((run) => run.conclusion === "failure").length;
  const successCount = runs.filter((run) => run.conclusion === "success").length;
  const failedJobs = (selected?.jobs ?? []).filter((job) => job.conclusion === "failure" || job.status === "failure");
  const logLines = useMemo(() => {
    const lines = (selected?.logs_text ?? "").split("\n");
    return errorsOnly ? lines.filter((line) => /error|fail|exception|fatal|traceback/i.test(line)) : lines;
  }, [errorsOnly, selected?.logs_text]);

  function analyzeSelected() {
    if (!selected) return;
    setTab("analysis");
    void analysis.run(`/api/workflow-runs/${selected.id}/analyze/stream`, `准备排查 CI「${selected.name}」，将流式展示失败定位、日志证据与根因判断。`);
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
        title="CI 排障"
        description="聚合 Workflow Run、失败 Job 与真实日志，生成失败归因、可能原因、排查步骤和阻塞判断。"
        actions={
          <>
            <Button variant="secondary" size="lg" onClick={() => void load()} disabled={!repoId || loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> 刷新
            </Button>
            <Button variant="primary" size="lg" onClick={analyzeSelected} disabled={!selected || analysis.running}>
              {analysis.running ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {analysis.running ? "排查中…" : "运行 CI Agent"}
            </Button>
          </>
        }
      >
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <StatTile label="Workflow Runs" value={runs.length} icon={PlaySquare} />
          <StatTile label="失败运行" value={failedCount} icon={XCircle} tone="danger" />
          <StatTile label="成功运行" value={successCount} icon={CheckCircle2} tone="success" />
          <StatTile label="失败 Job" value={failedJobs.length} icon={AlertTriangle} tone={failedJobs.length ? "warning" : "neutral"} />
        </div>
      </PageHeader>

      <div className="grid min-h-0 flex-1 overflow-y-auto scroll-thin lg:grid-cols-[360px_minmax(0,1fr)] lg:overflow-hidden">
        <aside className="border-b border-border bg-surface lg:flex lg:min-h-0 lg:flex-col lg:border-b-0 lg:border-r">
          <div className="grid gap-2 border-b border-border p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索 Workflow 或日志内容" className="pl-8" />
            </div>
            <Segmented
              className="w-full [&>button]:flex-1"
              items={[
                { value: "all", label: "全部" },
                { value: "failure", label: "失败" },
                { value: "success", label: "成功" }
              ]}
              value={filter}
              onChange={setFilter}
            />
            <div className="flex items-center justify-between text-2xs text-faint">
              <span>{filtered.length} 次运行</span>
              {selectedRepo && <span className="truncate">{selectedRepo.full_name}</span>}
            </div>
          </div>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto scroll-thin p-2">
            {loading && runs.length === 0 && (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted">
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> 正在读取 Workflow Run…
              </div>
            )}
            {filtered.map((run) => (
              <button
                key={run.id}
                type="button"
                onClick={() => setSelectedId(run.id)}
                className={cn(
                  "w-full rounded-md border px-2.5 py-2 text-left transition",
                  selectedId === run.id ? "border-brand/40 bg-brand-50" : "border-transparent hover:border-border hover:bg-sunken"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="line-clamp-2 text-xs font-medium leading-5 text-foreground">{run.name}</span>
                  <Badge tone={ciTone(run.status, run.conclusion)}>{run.conclusion || run.status}</Badge>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-2xs text-faint">
                  <Clock3 className="h-3 w-3" /> {formatRelativeTime(run.updated_at ?? run.created_at)}
                </div>
              </button>
            ))}
            {!loading && filtered.length === 0 && (
              <div className="px-3 py-10 text-center text-xs leading-5 text-faint">
                {runs.length === 0 ? "当前仓库还没有同步 Workflow Run。" : "没有匹配的运行记录。"}
              </div>
            )}
          </div>
        </aside>

        <main className="min-h-0 overflow-y-auto scroll-thin p-4 lg:p-5">
          {error ? (
            <ErrorState message={error} onRetry={() => void load()} />
          ) : !selectedRepo ? (
            <EmptyState icon={PlaySquare} title="未选择仓库" description="选择一个仓库后再查看 CI 运行。" />
          ) : !selected ? (
            <EmptyState icon={PlaySquare} title={loading ? "正在读取 Workflow Run" : "选择一次运行"} description={loading ? "正在加载仓库数据。" : "从左侧选择 Workflow Run 查看失败 Job、日志与 Agent 排障结论。"} />
          ) : (
            <div className="mx-auto max-w-5xl space-y-4">
              <Panel>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={ciTone(selected.status, selected.conclusion)} dot>{selected.conclusion || selected.status}</Badge>
                      <span className="text-2xs text-faint">{formatRelativeTime(selected.updated_at ?? selected.created_at)}</span>
                    </div>
                    <h2 className="mt-2 text-lg font-semibold leading-6 text-foreground">{selected.name}</h2>
                    <div className="mt-1 text-2xs text-muted">{failedJobs.length} 个失败 Job</div>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    {selected.html_url && (
                      <a href={selected.html_url} target="_blank" rel="noreferrer">
                        <Button size="sm" variant="secondary"><ExternalLink className="h-3.5 w-3.5" /> GitHub</Button>
                      </a>
                    )}
                    <Button size="sm" variant="secondary" onClick={openInWorkspace}>
                      <Bot className="h-3.5 w-3.5" /> 在工作台讨论
                    </Button>
                    <Button size="sm" variant="primary" onClick={analyzeSelected} disabled={analysis.running}>
                      {analysis.running ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                      {analysis.running ? "排查中" : analysis.result ? "重新排查" : "Agent 排障"}
                    </Button>
                  </div>
                </div>
              </Panel>

              <Tabs
                items={[
                  { value: "overview", label: "概览" },
                  { value: "logs", label: "日志", icon: Terminal },
                  { value: "analysis", label: "Agent 排障", icon: Sparkles }
                ]}
                value={tab}
                onChange={setTab}
                className="border-b border-border pb-1"
              />

              {tab === "overview" && (
                <div className="space-y-3">
                  <Panel>
                    <h3 className="text-xs font-semibold text-foreground">Jobs</h3>
                    <div className="mt-2 space-y-2">
                      {(selected.jobs ?? []).length === 0 && (
                        <p className="text-xs leading-5 text-faint">后端尚未返回 Job 明细。可查看日志或运行 Agent 排障获取结论。</p>
                      )}
                      {(selected.jobs ?? []).map((job, index) => {
                        const failed = job.conclusion === "failure";
                        return (
                          <div key={`${job.name}-${index}`} className={cn("rounded-md border px-3 py-2", failed ? "border-danger/25 bg-danger/5" : "border-border bg-surface")}>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-medium text-foreground">{job.name || `Job ${index + 1}`}</span>
                              <Badge tone={ciTone(job.status, job.conclusion)}>{job.conclusion || job.status || "unknown"}</Badge>
                            </div>
                            {(job.steps ?? []).length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {(job.steps ?? []).map((step, stepIndex) => (
                                  <span
                                    key={`${step.name}-${stepIndex}`}
                                    className={cn(
                                      "rounded border px-1.5 py-0.5 text-2xs",
                                      step.conclusion === "failure" ? "border-danger/25 bg-danger/10 text-danger" : "border-border bg-sunken text-muted"
                                    )}
                                  >
                                    {step.name || `Step ${stepIndex + 1}`}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </Panel>
                  <Panel>
                    <h3 className="text-xs font-semibold text-foreground">首个关键错误</h3>
                    <LogViewer text={extractFirstError(selected.logs_text)} errorsOnly={false} emptyLabel="日志中没有识别到明显错误块。" />
                  </Panel>
                </div>
              )}

              {tab === "logs" && (
                <Panel padded={false}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold text-foreground"><Terminal className="h-3.5 w-3.5 text-brand" /> 真实 CI 日志</h3>
                    <div className="flex items-center gap-2">
                      <span className="text-2xs text-faint">{logLines.length} 行</span>
                      <button type="button" onClick={() => setErrorsOnly((value) => !value)} className={cn("rounded border px-2 py-1 text-2xs", errorsOnly ? "border-warning/30 bg-warning/10 text-warning" : "border-border text-muted hover:bg-sunken")}>
                        仅错误行
                      </button>
                    </div>
                  </div>
                  <div className="p-3">
                    <LogViewer text={logLines.join("\n")} errorsOnly={errorsOnly} emptyLabel={selected.logs_text ? "没有匹配的行。" : "当前运行没有可用的日志文本。"} />
                  </div>
                </Panel>
              )}

              {tab === "analysis" && (
                <div className="space-y-3">
                  {analysis.error && <ErrorState message={analysis.error} onRetry={analyzeSelected} />}
                  {analysis.result ? (
                    <CIAnalysisResultView result={analysis.result} />
                  ) : analysis.running ? (
                    <Panel>
                      <div className="flex items-center gap-2 text-xs text-muted">
                        <LoaderCircle className="h-4 w-4 animate-spin text-brand" /> CI Agent 正在定位失败 Job、错误日志与相关代码…
                      </div>
                    </Panel>
                  ) : (
                    <Panel className="border-dashed">
                      <div className="flex flex-col items-center py-8 text-center">
                        <Sparkles className="h-6 w-6 text-brand" />
                        <h3 className="mt-2 text-sm font-semibold text-foreground">尚未运行 CI 排障</h3>
                        <p className="mt-1 max-w-md text-xs leading-5 text-muted">Agent 会结合失败 Job 与真实日志判断根因、阻塞状态并给出排查步骤。</p>
                        <Button variant="primary" className="mt-3" onClick={analyzeSelected}>
                          <Sparkles className="h-3.5 w-3.5" /> 运行 CI Agent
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

function CIAnalysisResultView({ result }: { result: CIAnalysisResult }) {
  return (
    <div className="space-y-3">
      <Panel className="border-brand/20 bg-brand-50/40">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={result.is_merge_blocking ? "danger" : "success"}>{result.is_merge_blocking ? "阻塞合并" : "不阻塞合并"}</Badge>
          <Badge tone="neutral">类型 {result.failure_type}</Badge>
          <ConfidenceBadge value={result.confidence} />
        </div>
        <p className="mt-2.5 text-sm leading-6 text-foreground">{result.root_cause || result.failure_summary}</p>
        {result.blocking_reason && <p className="mt-1 text-xs leading-5 text-muted">{result.blocking_reason}</p>}
      </Panel>

      <div className="grid gap-3 md:grid-cols-2">
        <BulletSection title="排查计划" items={result.plan ?? []} emptyLabel="暂无计划记录。" />
        <BulletSection title="已执行步骤" items={result.executed_steps ?? []} emptyLabel="暂无执行记录。" />
      </div>

      {result.first_error && (
        <Panel>
          <h3 className="text-xs font-semibold text-foreground">首个关键错误块</h3>
          <LogViewer text={result.first_error} errorsOnly={false} emptyLabel="没有关键错误块。" />
        </Panel>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <BulletSection title="可能原因" items={result.possible_causes ?? []} emptyLabel="暂无可能原因。" tone="warn" />
        <BulletSection title="修复步骤" items={result.fix_steps ?? []} emptyLabel="暂无修复步骤。" />
        <BulletSection title="排查步骤" items={result.debug_steps ?? []} emptyLabel="暂无排查步骤。" />
        <BulletSection title="相关文件" items={result.related_files ?? []} emptyLabel="暂无相关文件。" />
      </div>
    </div>
  );
}

function LogViewer({ text, errorsOnly, emptyLabel }: { text?: string | null; errorsOnly: boolean; emptyLabel: string }) {
  const lines = useMemo(() => {
    const all = (text ?? "").split("\n");
    return errorsOnly ? all.filter((line) => /error|fail|exception|fatal|traceback/i.test(line)) : all;
  }, [errorsOnly, text]);
  const content = lines.join("\n").trim();
  if (!content) return <div className="rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-faint">{emptyLabel}</div>;
  return <pre className="log-view">{content}</pre>;
}

function extractFirstError(logs?: string | null) {
  if (!logs) return "";
  const lines = logs.split("\n");
  const index = lines.findIndex((line) => /error|exception|fatal|traceback|failed/i.test(line));
  if (index < 0) return "";
  return lines.slice(Math.max(0, index - 3), Math.min(lines.length, index + 18)).join("\n");
}

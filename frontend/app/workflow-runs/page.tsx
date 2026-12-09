"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  GitBranch,
  LoaderCircle,
  RefreshCw,
  ShieldAlert,
  Workflow
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useRepos } from "@/components/providers/repo-provider";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Markdown,
  PageHeader,
  Panel,
  StatTile,
  StatusDot,
  cn
} from "@/components/ui";
import { apiGet } from "@/lib/api";
import { runTone } from "@/components/ui";
import { formatDateTime, formatRelativeTime, percent } from "@/lib/utils";

type WorkflowTask = {
  id: string;
  task_id: string;
  agent_name: string;
  task_type: string;
  status: string;
  summary: string;
  error?: string | null;
};

type WorkflowRun = {
  id: string;
  repo_id?: string | null;
  goal: string;
  status: string;
  spec: {
    workflow_id?: string;
    tasks?: Array<{ id: string; dependencies?: string[]; agent_name?: string; task_type?: string }>;
    requires_human_confirmation?: boolean;
    acceptance_criteria?: string[];
  };
  observation: {
    status?: string;
    confidence?: number;
    findings?: Array<{ severity?: string; message?: string }>;
  };
  final_answer: string;
  metrics: Record<string, number | string>;
  created_at?: string | null;
  completed_at?: string | null;
  tasks: WorkflowTask[];
};

const statusLabel: Record<string, string> = {
  success: "运行成功",
  completed: "运行成功",
  failed: "运行失败",
  running: "运行中",
  queued: "排队中",
  blocked: "已阻塞"
};

export default function WorkflowRunsPage() {
  const { selectedRepo, repos, setSelectedRepoId } = useRepos();
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(repoId?: string) {
    if (!repoId) {
      setRuns([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const items = await apiGet<WorkflowRun[]>(`/api/chat/workflow-runs?repo_id=${repoId}`);
      setRuns(items);
      setSelectedId((current) => (items.some((item) => item.id === current) ? current : items[0]?.id ?? ""));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "读取工作流记录失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(selectedRepo?.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRepo?.id]);

  const selected = useMemo(() => runs.find((item) => item.id === selectedId) ?? runs[0], [runs, selectedId]);
  const completedTasks = selected?.tasks.filter((task) => ["success", "completed"].includes(task.status)).length ?? 0;
  const findings = selected?.observation.findings ?? [];
  const successCount = runs.filter((run) => ["success", "completed"].includes(run.status)).length;
  const failedCount = runs.filter((run) => run.status === "failed").length;

  return (
    <>
      <PageHeader
        eyebrow="AGENT ENGINEERING"
        title="工作流记录"
        description="查看 Planner 任务图、专用 Agent 执行结果、Observer 交叉检查与 Synthesis 最终结论。"
        actions={
          <>
            <select
              value={selectedRepo?.id ?? ""}
              onChange={(event) => setSelectedRepoId(event.target.value)}
              className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-foreground outline-none focus:border-brand/60"
              aria-label="选择仓库"
            >
              {repos.length === 0 && <option value="">暂无仓库</option>}
              {repos.map((repo) => <option key={repo.id} value={repo.id}>{repo.full_name}</option>)}
            </select>
            <Button variant="secondary" size="lg" onClick={() => void load(selectedRepo?.id)} disabled={!selectedRepo || loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> 刷新
            </Button>
          </>
        }
      >
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <StatTile label="工作流运行" value={runs.length} icon={Workflow} />
          <StatTile label="成功" value={successCount} icon={CheckCircle2} tone="success" />
          <StatTile label="失败" value={failedCount} icon={AlertTriangle} tone={failedCount ? "danger" : "neutral"} />
          <StatTile label="当前任务完成" value={selected ? `${completedTasks}/${selected.tasks.length}` : "—"} icon={GitBranch} tone="brand" />
        </div>
      </PageHeader>

      <div className="grid min-h-0 flex-1 overflow-y-auto scroll-thin lg:grid-cols-[330px_minmax(0,1fr)] lg:overflow-hidden">
        <aside className="border-b border-border bg-surface lg:flex lg:min-h-0 lg:flex-col lg:border-b-0 lg:border-r">
          <div className="border-b border-border px-3 py-2.5">
            <div className="eyebrow">运行记录</div>
            <div className="mt-1 text-xs text-muted">{runs.length} 次多 Agent 工作流</div>
          </div>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto scroll-thin p-2">
            {loading && runs.length === 0 && (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted"><LoaderCircle className="h-3.5 w-3.5 animate-spin" /> 正在读取工作流…</div>
            )}
            {runs.map((run) => (
              <button
                key={run.id}
                type="button"
                onClick={() => setSelectedId(run.id)}
                className={cn(
                  "w-full rounded-md border px-2.5 py-2 text-left transition",
                  selected?.id === run.id ? "border-brand/40 bg-brand-50" : "border-transparent hover:border-border hover:bg-sunken"
                )}
              >
                <div className="flex items-start gap-2">
                  <StatusDot tone={runTone(run.status)} />
                  <span className="line-clamp-2 text-xs font-medium leading-5 text-foreground">{run.goal}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-2xs text-faint">
                  <span>{statusLabel[run.status] || run.status}</span>
                  <span>{formatRelativeTime(run.created_at)}</span>
                </div>
              </button>
            ))}
            {!loading && runs.length === 0 && (
              <div className="px-3 py-10 text-center text-xs leading-5 text-faint">暂无工作流记录。在 Agent 工作台使用计划模式执行一次多 Agent 任务后会显示在这里。</div>
            )}
          </div>
        </aside>

        <main className="min-h-0 overflow-y-auto scroll-thin p-4 lg:p-5">
          {error ? (
            <ErrorState message={error} onRetry={() => void load(selectedRepo?.id)} />
          ) : !selectedRepo ? (
            <EmptyState icon={Workflow} title="未选择仓库" description="选择一个仓库后查看多 Agent 工作流记录。" />
          ) : !selected ? (
            <EmptyState icon={Workflow} title={loading ? "正在读取工作流" : "暂无工作流"} description={loading ? "正在加载仓库数据。" : "计划模式下的多 Agent 运行会持久化到这里。"} />
          ) : (
            <div className="mx-auto max-w-5xl space-y-4">
              <Panel>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={runTone(selected.status)} dot>{statusLabel[selected.status] || selected.status}</Badge>
                  <Badge tone="neutral" mono>{selected.spec.workflow_id || selected.id.slice(0, 8)}</Badge>
                  {selected.spec.requires_human_confirmation && <Badge tone="warning">需要人工确认</Badge>}
                  <span className="ml-auto inline-flex items-center gap-1 text-2xs text-faint"><Clock3 className="h-3 w-3" /> {formatDateTime(selected.created_at)}</span>
                </div>
                <h2 className="mt-2.5 text-lg font-semibold leading-6 text-foreground">{selected.goal}</h2>
                {!!selected.spec.acceptance_criteria?.length && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selected.spec.acceptance_criteria.map((item) => <Badge key={item} tone="neutral">{item}</Badge>)}
                  </div>
                )}
              </Panel>

              <Panel>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-foreground">Agent 执行链</h3>
                  <span className="text-2xs text-faint">{completedTasks}/{selected.tasks.length} 完成</span>
                </div>
                <div className="mt-3 space-y-2">
                  {selected.tasks.map((task, index) => {
                    const ok = ["success", "completed"].includes(task.status);
                    const failed = task.status === "failed";
                    const planTask = selected.spec.tasks?.find((item) => item.id === task.task_id);
                    return (
                      <div key={task.id} className={cn("relative rounded-md border p-3", failed ? "border-danger/25 bg-danger/5" : "border-border bg-surface")}>
                        {index < selected.tasks.length - 1 && <span className="absolute bottom-[-9px] left-[22px] h-[9px] w-px bg-border" />}
                        <div className="flex items-start gap-2.5">
                          <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-2xs font-semibold", failed ? "bg-danger/10 text-danger" : ok ? "bg-success/10 text-success" : "bg-sunken text-muted")}>
                            {ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : failed ? <AlertTriangle className="h-3.5 w-3.5" /> : <Clock3 className="h-3.5 w-3.5" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-semibold text-foreground">{task.agent_name}</span>
                              <Badge tone="neutral" mono>{task.task_type}</Badge>
                              <Badge tone={ok ? "success" : failed ? "danger" : "info"}>{task.status}</Badge>
                              {planTask?.dependencies?.length ? <span className="text-2xs text-faint">依赖：{planTask.dependencies.join(", ")}</span> : null}
                            </div>
                            <p className="mt-1 text-xs leading-5 text-muted">{task.summary || task.error || "任务尚未返回摘要。"}</p>
                            {task.error && <div className="mt-1 rounded bg-danger/10 px-2 py-1 text-2xs text-danger">{task.error}</div>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {selected.tasks.length === 0 && <p className="text-xs text-faint">没有任务记录。</p>}
                </div>
              </Panel>

              <div className="grid gap-3 lg:grid-cols-2">
                <Panel>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground"><ShieldAlert className="h-3.5 w-3.5 text-warning" /> Observer 交叉检查</div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Badge tone={selected.observation.status === "passed" ? "success" : "warning"}>{selected.observation.status || "unknown"}</Badge>
                    {typeof selected.observation.confidence === "number" && <span className="text-2xs text-faint">置信度 {percent(selected.observation.confidence)}</span>}
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {findings.length === 0 && <p className="text-xs text-faint">没有记录到 Observer findings。</p>}
                    {findings.map((finding, index) => (
                      <div key={index} className="rounded bg-sunken px-2.5 py-1.5 text-xs leading-5 text-muted">
                        {finding.severity && <Badge tone={finding.severity === "high" ? "danger" : "warning"} className="mr-1.5">{finding.severity}</Badge>}
                        {finding.message}
                      </div>
                    ))}
                  </div>
                </Panel>

                <Panel>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground"><Workflow className="h-3.5 w-3.5 text-brand" /> 运行指标</div>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {Object.entries(selected.metrics ?? {}).slice(0, 8).map(([key, value]) => (
                      <div key={key} className="rounded bg-sunken px-2 py-1.5">
                        <div className="text-2xs text-faint">{key}</div>
                        <div className="mt-0.5 truncate text-xs font-medium text-foreground">{String(value)}</div>
                      </div>
                    ))}
                    {Object.keys(selected.metrics ?? {}).length === 0 && <p className="col-span-2 text-xs text-faint">没有运行指标。</p>}
                  </div>
                </Panel>
              </div>

              <Panel>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground"><GitBranch className="h-3.5 w-3.5 text-brand" /> Synthesis 最终结论</div>
                <div className="mt-2">
                  {selected.final_answer ? <Markdown content={selected.final_answer} /> : <p className="text-xs text-faint">工作流尚未产出最终结论。</p>}
                </div>
              </Panel>

              <div className="flex items-center gap-2 text-2xs text-faint">
                <Clock3 className="h-3 w-3" /> 创建于 {formatDateTime(selected.created_at)} · 完成于 {formatDateTime(selected.completed_at)}
              </div>
            </div>
          )}
        </main>
      </div>
    </>
  );
}

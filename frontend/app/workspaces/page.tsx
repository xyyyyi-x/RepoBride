"use client";

import { BarChart3, FolderGit2, Layers3, LoaderCircle, Plus, RefreshCw, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
  Badge,
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Markdown,
  PageBody,
  PageHeader,
  Panel,
  StatTile,
  TextArea
} from "@/components/ui";
import { apiGet, apiPost } from "@/lib/api";
import type { Repository } from "@/lib/types";

type Workspace = {
  id: string;
  name: string;
  description?: string | null;
  repo_ids: string[];
};

type MultiRepoReport = {
  report_markdown: string;
  metrics: Record<string, number>;
  repo_summaries: Array<Record<string, unknown>>;
};

function toDateInput(date: Date) {
  return date.toISOString().slice(0, 10);
}

export default function WorkspacesPage() {
  const today = useMemo(() => new Date(), []);
  const start = useMemo(() => {
    const value = new Date(today);
    value.setDate(value.getDate() - 6);
    return value;
  }, [today]);

  const [repos, setRepos] = useState<Repository[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [name, setName] = useState("研发团队");
  const [description, setDescription] = useState("");
  const [selectedRepos, setSelectedRepos] = useState<string[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [startDate, setStartDate] = useState(toDateInput(start));
  const [endDate, setEndDate] = useState(toDateInput(today));
  const [report, setReport] = useState<MultiRepoReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    try {
      const [repoItems, workspaceItems] = await Promise.all([apiGet<Repository[]>("/api/repos"), apiGet<Workspace[]>("/api/workspaces")]);
      setRepos(repoItems);
      setWorkspaces(workspaceItems);
      setSelectedRepos(repoItems.slice(0, 2).map((repo) => repo.id));
      setWorkspaceId(workspaceItems[0]?.id || "");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "读取工作区失败");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createWorkspace() {
    if (!name.trim()) return;
    setLoading(true);
    setError("");
    try {
      await apiPost<Workspace>("/api/workspaces", { name: name.trim(), description: description.trim() || null, repo_ids: selectedRepos });
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "创建 Workspace 失败");
    } finally {
      setLoading(false);
    }
  }

  async function generateReport() {
    setLoading(true);
    setError("");
    try {
      const data = await apiPost<MultiRepoReport>("/api/workspaces/multi-repo-report", {
        workspace_id: workspaceId || undefined,
        repo_ids: workspaceId ? [] : selectedRepos,
        start_date: startDate,
        end_date: endDate
      });
      setReport(data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "生成多仓库报告失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="TEAM COLLABORATION"
        title="团队工作区"
        description="把多个仓库聚合成 workspace，生成跨仓库研发周报与风险概览。"
        actions={
          <Button variant="secondary" size="lg" onClick={() => void load()}>
            <RefreshCw className="h-4 w-4" /> 刷新
          </Button>
        }
      >
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <StatTile label="Workspace" value={workspaces.length} icon={Users} />
          <StatTile label="可用仓库" value={repos.length} icon={FolderGit2} />
          <StatTile label="已选择仓库" value={selectedRepos.length} icon={Layers3} tone="brand" />
          <StatTile label="报告状态" value={report ? "已生成" : "未生成"} icon={BarChart3} tone={report ? "success" : "neutral"} />
        </div>
      </PageHeader>

      <PageBody>
        <div className="mx-auto max-w-6xl space-y-4">
          {error && <ErrorState message={error} onRetry={() => setError("")} />}
          <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
            <div className="space-y-3">
              <Panel>
                <h2 className="text-xs font-semibold text-foreground">创建 Workspace</h2>
                <div className="mt-3 grid gap-3">
                  <Field label="名称">
                    <Input value={name} onChange={(event) => setName(event.target.value)} />
                  </Field>
                  <Field label="描述" hint="可选">
                    <TextArea value={description} onChange={(event) => setDescription(event.target.value)} className="min-h-16" placeholder="例如：核心研发小组的跨仓库视图" />
                  </Field>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">仓库</span>
                      <span className="text-2xs text-faint">{selectedRepos.length} 个已选</span>
                    </div>
                    <div className="max-h-52 space-y-1 overflow-y-auto scroll-thin">
                      {repos.map((repo) => (
                        <Checkbox
                          key={repo.id}
                          label={repo.full_name}
                          checked={selectedRepos.includes(repo.id)}
                          onChange={(checked) =>
                            setSelectedRepos((current) => (checked ? [...current, repo.id] : current.filter((id) => id !== repo.id)))
                          }
                        />
                      ))}
                      {repos.length === 0 && <p className="rounded border border-dashed border-border px-3 py-4 text-center text-2xs text-faint">还没有仓库。</p>}
                    </div>
                  </div>
                  <Button variant="primary" onClick={() => void createWorkspace()} disabled={loading || !name.trim() || selectedRepos.length === 0}>
                    <Plus className="h-4 w-4" /> 创建 Workspace
                  </Button>
                </div>
              </Panel>

              <Panel>
                <h2 className="text-xs font-semibold text-foreground">生成多仓库周报</h2>
                <div className="mt-3 grid gap-3">
                  <Field label="使用 Workspace" hint="留空则使用上方勾选仓库">
                    <select value={workspaceId} onChange={(event) => setWorkspaceId(event.target.value)} className="h-8.5 w-full rounded-md border border-border bg-surface px-2.5 text-xs outline-none focus:border-brand/60">
                      <option value="">使用勾选仓库</option>
                      {workspaces.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="开始日期"><Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></Field>
                    <Field label="结束日期"><Input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} /></Field>
                  </div>
                  <Button variant="primary" onClick={() => void generateReport()} disabled={loading || (!workspaceId && selectedRepos.length === 0)}>
                    {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <BarChart3 className="h-4 w-4" />}
                    {loading ? "生成中" : "生成多仓库周报"}
                  </Button>
                </div>
              </Panel>
            </div>

            <div className="space-y-3">
              <Panel>
                <h2 className="text-xs font-semibold text-foreground">Workspace 列表</h2>
                <div className="mt-2 space-y-1.5">
                  {workspaces.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setWorkspaceId(item.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition ${
                        workspaceId === item.id ? "border-brand/40 bg-brand-50" : "border-border hover:bg-sunken"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-medium text-foreground">{item.name}</span>
                        {item.description && <span className="mt-0.5 block truncate text-2xs text-faint">{item.description}</span>}
                      </span>
                      <Badge tone="neutral">{item.repo_ids.length} repos</Badge>
                    </button>
                  ))}
                  {workspaces.length === 0 && <p className="rounded border border-dashed border-border px-3 py-6 text-center text-xs text-faint">暂无 workspace。</p>}
                </div>
              </Panel>

              <Panel>
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold text-foreground">多仓库周报</h2>
                  {report && <span className="text-2xs text-faint">{Object.keys(report.metrics).length} 项指标</span>}
                </div>
                {report ? (
                  <div className="mt-3 space-y-3">
                    {Object.keys(report.metrics).length > 0 && (
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                        {Object.entries(report.metrics).map(([key, value]) => (
                          <div key={key} className="rounded bg-sunken px-2 py-1.5 text-center">
                            <div className="text-xs font-semibold text-foreground">{value}</div>
                            <div className="mt-0.5 truncate text-2xs text-faint">{key}</div>
                          </div>
                        ))}
                      </div>
                    )}
                    <Markdown content={report.report_markdown} />
                  </div>
                ) : (
                  <EmptyState icon={BarChart3} title="尚未生成报告" description="创建 workspace 或勾选仓库后生成多仓库周报。" className="mt-3 min-h-40" />
                )}
              </Panel>
            </div>
          </div>
        </div>
      </PageBody>
    </>
  );
}

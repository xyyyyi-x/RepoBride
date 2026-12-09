"use client";

import {
  ArrowRight,
  Boxes,
  Camera,
  Code2,
  FileCode2,
  LoaderCircle,
  Network,
  RefreshCw,
  Search,
  Waypoints
} from "lucide-react";
import { useEffect, useState } from "react";

import { useRepos } from "@/components/providers/repo-provider";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Panel,
  StatTile,
  Tabs,
  cn
} from "@/components/ui";
import { apiGet, apiPost } from "@/lib/api";
import { runTone } from "@/components/ui";

type PullRequest = {
  id: string;
  number: number;
  title: string;
  head_branch?: string | null;
};

type CodeGraph = {
  query: string;
  symbols: Array<{ id: string; path: string; name: string; kind: string; start_line?: number | null; pr_number?: number | null }>;
  relations: Array<{ id: string; source_name?: string | null; target_name: string; relation_type: string; path?: string | null; pr_number?: number | null }>;
  documents: Array<{ id: string; title: string; path?: string; snippet: string; pr_number?: number | null }>;
};

type PrSnapshot = {
  status: string;
  message?: string | null;
  snapshot_name?: string | null;
  branch?: string | null;
  commit_sha?: string | null;
  pr_id?: string | null;
  pr_number?: number | null;
  indexed_symbols?: number | null;
};

type ResultTab = "symbols" | "relations" | "documents";

export default function CodeGraphPage() {
  const { selectedRepo, repos, setSelectedRepoId } = useRepos();
  const [prs, setPrs] = useState<PullRequest[]>([]);
  const [prId, setPrId] = useState("");
  const [query, setQuery] = useState("");
  const [graph, setGraph] = useState<CodeGraph | null>(null);
  const [snapshot, setSnapshot] = useState<PrSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<ResultTab>("symbols");

  const repoId = selectedRepo?.id;

  async function loadPrs(id?: string) {
    if (!id) {
      setPrs([]);
      return;
    }
    try {
      const items = await apiGet<PullRequest[]>(`/api/repos/${id}/pull-requests`).catch(() => []);
      setPrs(items);
      setPrId(items[0]?.id || "");
      setSnapshot(null);
    } catch {
      setPrs([]);
    }
  }

  useEffect(() => {
    setGraph(null);
    setError("");
    setSnapshot(null);
    void loadPrs(repoId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoId]);

  async function searchGraph(snapshotPrId?: string) {
    if (!repoId) return;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ q: query });
      const activeSnapshotPrId = snapshotPrId ?? (snapshot?.status === "ready" ? prId : "");
      if (activeSnapshotPrId) params.set("pr_id", activeSnapshotPrId);
      setGraph(await apiGet<CodeGraph>(`/api/repos/${repoId}/code-graph/search?${params.toString()}`));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "代码图检索失败");
    } finally {
      setLoading(false);
    }
  }

  async function prepareSnapshot() {
    if (!prId) return;
    setLoading(true);
    setError("");
    try {
      const nextSnapshot = await apiPost<PrSnapshot>(`/api/pull-requests/${prId}/snapshot`, {});
      setSnapshot(nextSnapshot);
      await searchGraph(nextSnapshot.status === "ready" ? prId : undefined);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "准备 PR 快照失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="KNOWLEDGE & CONTEXT"
        title="代码知识图谱"
        description="检索代码 symbol、调用与导入关系，并为 PR 分支准备独立的代码快照。"
        actions={
          <select
            value={repoId ?? ""}
            onChange={(event) => setSelectedRepoId(event.target.value)}
            className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-foreground outline-none focus:border-brand/60"
            aria-label="选择仓库"
          >
            {repos.length === 0 && <option value="">暂无仓库</option>}
            {repos.map((repo) => <option key={repo.id} value={repo.id}>{repo.full_name}</option>)}
          </select>
        }
      >
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <StatTile label="Symbols" value={graph?.symbols.length ?? "—"} icon={Code2} />
          <StatTile label="Relations" value={graph?.relations.length ?? "—"} icon={Waypoints} />
          <StatTile label="代码片段" value={graph?.documents.length ?? "—"} icon={FileCode2} />
          <StatTile label="PR 快照" value={snapshot ? snapshot.status : "未准备"} icon={Camera} tone={snapshot?.status === "ready" ? "success" : "neutral"} />
        </div>
      </PageHeader>

      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin p-4 lg:p-5">
        <div className="mx-auto grid max-w-6xl gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
          <div className="space-y-3">
            <Panel>
              <h2 className="flex items-center gap-1.5 text-xs font-semibold text-foreground"><Search className="h-3.5 w-3.5 text-brand" /> 图谱检索</h2>
              <div className="mt-3 grid gap-3">
                <Field label="Symbol / 文件路径">
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") void searchGraph();
                    }}
                    placeholder="例如 ChatAgent / app/services"
                  />
                </Field>
                <Button variant="primary" onClick={() => void searchGraph()} disabled={!repoId || loading}>
                  {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Network className="h-4 w-4" />}
                  {loading ? "检索中" : "搜索代码图"}
                </Button>
              </div>
            </Panel>

            <Panel>
              <h2 className="flex items-center gap-1.5 text-xs font-semibold text-foreground"><Camera className="h-3.5 w-3.5 text-brand" /> PR 分支快照</h2>
              <p className="mt-1 text-2xs leading-4 text-muted">为 PR 的 head 分支创建独立 worktree 并索引代码，避免污染主分支上下文。</p>
              <div className="mt-3 grid gap-2.5">
                <Field label="Pull Request">
                  <select
                    value={prId}
                    onChange={(event) => {
                      setPrId(event.target.value);
                      setSnapshot(null);
                      setGraph(null);
                    }}
                    className="h-8.5 w-full rounded-md border border-border bg-surface px-2.5 text-xs text-foreground outline-none focus:border-brand/60"
                    aria-label="选择 PR"
                  >
                    {prs.length === 0 && <option value="">暂无 PR</option>}
                    {prs.map((pr) => <option key={pr.id} value={pr.id}>#{pr.number} {pr.title}</option>)}
                  </select>
                </Field>
                <Button variant="secondary" onClick={() => void prepareSnapshot()} disabled={!prId || loading}>
                  <Camera className="h-3.5 w-3.5" /> 准备 PR 快照
                </Button>
              </div>
              {snapshot && (
                <div className="mt-3 rounded-md border border-border bg-sunken/60 p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-foreground">{snapshot.snapshot_name || "PR 分支快照"}</span>
                    <Badge tone={runTone(snapshot.status)}>{snapshot.status}</Badge>
                  </div>
                  <div className="mt-1.5 space-y-0.5 text-2xs text-muted">
                    {snapshot.branch && <div>分支：{snapshot.branch}</div>}
                    {snapshot.commit_sha && <div className="font-mono">Commit：{snapshot.commit_sha.slice(0, 12)}</div>}
                    {typeof snapshot.indexed_symbols === "number" && <div>符号：{snapshot.indexed_symbols}</div>}
                    {snapshot.message && <div className="text-faint">{snapshot.message}</div>}
                  </div>
                </div>
              )}
            </Panel>

            <Panel className="bg-sunken/40">
              <div className="flex items-start gap-2 text-2xs leading-5 text-muted">
                <Boxes className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                代码图结果来自真实索引。若仓库尚未建立代码索引，可先运行项目记忆索引或在仓库同步后重新检索。
              </div>
            </Panel>
          </div>

          <div className="min-w-0 space-y-3">
            {error && <ErrorState message={error} onRetry={() => void searchGraph()} />}
            {loading && !graph && (
              <div className="flex items-center justify-center gap-2 py-16 text-xs text-muted"><LoaderCircle className="h-4 w-4 animate-spin" /> 正在检索代码图…</div>
            )}
            {!graph && !loading ? (
              <EmptyState icon={Network} title="尚未检索代码图" description="输入 symbol 或文件路径，或准备 PR 快照后开始检索。" className="min-h-72" />
            ) : graph ? (
              <>
                <Tabs
                  items={[
                    { value: "symbols", label: "Symbols", count: graph.symbols.length, icon: Code2 },
                    { value: "relations", label: "Relations", count: graph.relations.length, icon: Waypoints },
                    { value: "documents", label: "代码片段", count: graph.documents.length, icon: FileCode2 }
                  ]}
                  value={tab}
                  onChange={setTab}
                  className="border-b border-border pb-1"
                />
                {tab === "symbols" && (
                  <Panel padded={false} className="overflow-hidden">
                    <div className="divide-y divide-border">
                      {graph.symbols.map((item) => (
                        <div key={item.id} className="flex items-start gap-2 px-3 py-2.5">
                          <Code2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-semibold text-foreground">{item.name}</span>
                              <Badge tone="neutral">{item.kind}</Badge>
                              {item.pr_number && <Badge tone="brand">PR #{item.pr_number}</Badge>}
                            </div>
                            <div className="mt-0.5 truncate font-mono text-2xs text-faint">{item.path}:{item.start_line || 1}</div>
                          </div>
                        </div>
                      ))}
                      {graph.symbols.length === 0 && <div className="px-3 py-10 text-center text-xs text-faint">没有匹配的 symbol。</div>}
                    </div>
                  </Panel>
                )}
                {tab === "relations" && (
                  <Panel padded={false} className="overflow-hidden">
                    <div className="divide-y divide-border">
                      {graph.relations.slice(0, 60).map((item) => (
                        <div key={item.id} className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-xs">
                          <span className="font-mono text-foreground">{item.source_name || item.path || "module"}</span>
                          <ArrowRight className="h-3 w-3 text-faint" />
                          <Badge tone="neutral" mono>{item.relation_type}</Badge>
                          <span className="font-mono text-foreground">{item.target_name}</span>
                          {item.pr_number && <span className="text-2xs text-faint">PR #{item.pr_number}</span>}
                        </div>
                      ))}
                      {graph.relations.length === 0 && <div className="px-3 py-10 text-center text-xs text-faint">没有匹配的关系。</div>}
                    </div>
                  </Panel>
                )}
                {tab === "documents" && (
                  <div className="space-y-2">
                    {graph.documents.map((item) => (
                      <Panel key={item.id}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-medium text-foreground">{item.title}</span>
                          {item.path && <span className="font-mono text-2xs text-faint">{item.path}</span>}
                          {item.pr_number && <Badge tone="brand">PR #{item.pr_number}</Badge>}
                        </div>
                        <pre className="log-view mt-2">{item.snippet}</pre>
                      </Panel>
                    ))}
                    {graph.documents.length === 0 && <EmptyState icon={FileCode2} title="没有代码片段" description="尝试更宽泛的 symbol 或路径关键词。" />}
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}

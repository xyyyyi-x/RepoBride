"use client";

import Link from "next/link";
import {
  BookOpen,
  Database,
  FileText,
  Layers3,
  LoaderCircle,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  InlineNotice,
  Markdown,
  PageHeader,
  Panel,
  ScoreBar,
  Select,
  TextArea,
  cn
} from "@/components/ui";
import { useRepos } from "@/components/providers/repo-provider";
import { apiDelete, apiGet, apiPost, apiUpload } from "@/lib/api";
import type { Repository } from "@/lib/types";
import { formatNumber } from "@/lib/utils";

type KnowledgeItem = {
  id: string;
  source_type: string;
  title: string;
  content_preview: string;
  metadata: Record<string, unknown>;
  chunk_count: number;
  created_at?: string | null;
};

type RAGSource = {
  citation: number;
  document_id: string;
  source_id: string;
  source_type: string;
  title: string;
  snippet: string;
  score: number;
  metadata: Record<string, unknown>;
  retrieval: Record<string, unknown>;
};

type RAGAnswer = {
  question: string;
  answer: string;
  sources: RAGSource[];
  retrieval_count: number;
  generation_mode: "llm" | "extractive" | "no_evidence";
  answer_gate?: { decision?: string; reason?: string; evidence_count?: number; top_score?: number };
  model?: string | null;
  took_ms: number;
};

type RAGSearch = {
  query: string;
  results: RAGSource[];
  result_count: number;
  took_ms: number;
};

type RAGStatus = {
  repo_id: string;
  document_count: number;
  source_count: number;
  source_types: Record<string, number>;
  embedding: { provider?: string; model?: string; dimensions?: number };
  vector_store: { backend?: string; status?: string; available?: boolean; error?: string | null; fallback?: string };
  generation: { llm_configured?: boolean; model?: string | null; fallback?: string };
  supported_files: string[];
};

type ChatTurn = {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode?: RAGAnswer["generation_mode"];
  tookMs?: number;
  sourceCount?: number;
  gate?: string;
  gateReason?: string;
  model?: string | null;
};

const sourceTypeLabels: Record<string, string> = {
  knowledge_file: "文档",
  memory_note: "笔记",
  project_doc: "项目文档",
  project_overview: "项目概览",
  issue: "Issue",
  pull_request: "PR",
  workflow_run: "CI",
  team_member: "成员",
  weekly_report: "周报"
};

function sourceLabel(value: string) {
  return sourceTypeLabels[value] ?? value.replaceAll("_", " ");
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export default function RAGPage() {
  const { selectedRepoId: globalRepoId, setSelectedRepoId: setGlobalRepoId } = useRepos();
  const [repos, setRepos] = useState<Repository[]>([]);
  const [repoId, setRepoId] = useState("");
  const [knowledge, setKnowledge] = useState<KnowledgeItem[]>([]);
  const [status, setStatus] = useState<RAGStatus | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [sources, setSources] = useState<RAGSource[]>([]);
  const [question, setQuestion] = useState("");
  const [topK, setTopK] = useState(5);
  const [sourceType, setSourceType] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const qaScrollRef = useRef<HTMLDivElement>(null);

  const currentRepo = useMemo(() => repos.find((repo) => repo.id === repoId) ?? null, [repos, repoId]);
  const availableSourceTypes = useMemo(() => Object.keys(status?.source_types ?? {}).sort(), [status]);

  async function loadRepos(preferredId?: string) {
    const items = await apiGet<Repository[]>("/api/rag/repositories");
    setRepos(items);
    setRepoId(preferredId && items.some((item) => item.id === preferredId) ? preferredId : repoId && items.some((item) => item.id === repoId) ? repoId : items[0]?.id ?? "");
  }

  async function loadKnowledge(id: string) {
    const [nextKnowledge, nextStatus] = await Promise.all([
      apiGet<KnowledgeItem[]>(`/api/repos/${id}/knowledge`),
      apiGet<RAGStatus>(`/api/rag/${id}/status`)
    ]);
    setKnowledge(nextKnowledge);
    setStatus(nextStatus);
  }

  useEffect(() => {
    loadRepos().catch((reason) => setError(errorMessage(reason)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (globalRepoId && globalRepoId !== repoId && repos.some((repo) => repo.id === globalRepoId)) {
      setRepoId(globalRepoId);
      setTurns([]);
      setSources([]);
    }
  }, [globalRepoId, repos, repoId]);

  useEffect(() => {
    if (!repoId) {
      setKnowledge([]);
      setStatus(null);
      return;
    }
    setError(null);
    loadKnowledge(repoId).catch((reason) => setError(errorMessage(reason)));
  }, [repoId]);

  useEffect(() => {
    const node = qaScrollRef.current;
    if (!node) return;
    node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [turns, busy]);

  function resetConversation() {
    setTurns([]);
    setSources([]);
  }

  async function uploadFile(file?: File) {
    if (!file || !repoId) return;
    setBusy("upload");
    setError(null);
    setNotice(null);
    try {
      const body = new FormData();
      body.append("file", file);
      await apiUpload(`/api/rag/repositories/${repoId}/documents`, body);
      setNotice("文件已提交，正在解析、分段并建立索引。");
      await new Promise((resolve) => window.setTimeout(resolve, 900));
      await loadKnowledge(repoId);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(null);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function removeKnowledge(item: KnowledgeItem) {
    if (!repoId || !window.confirm(`删除“${item.title}”及其全部切片？`)) return;
    setBusy(`delete:${item.id}`);
    setError(null);
    try {
      await apiDelete(`/api/rag/repositories/${repoId}/documents/${item.id}`);
      await loadKnowledge(repoId);
      setNotice("资料已从索引中删除。");
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(null);
    }
  }

  async function reindex() {
    if (!repoId) return;
    setBusy("reindex");
    setError(null);
    try {
      const result = await apiPost<{ indexed_documents: number }>(`/api/rag/${repoId}/reindex`, {});
      await loadKnowledge(repoId);
      setNotice(`已重建 ${result.indexed_documents} 个文档向量。`);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(null);
    }
  }

  function queryBody() {
    return { question: question.trim(), top_k: topK, source_types: sourceType ? [sourceType] : [] };
  }

  async function ask() {
    const prompt = question.trim();
    if (!repoId || !prompt || busy) return;
    setTurns((current) => [...current, { id: crypto.randomUUID(), role: "user", content: prompt }]);
    setQuestion("");
    setBusy("ask");
    setError(null);
    try {
      const result = await apiPost<RAGAnswer>(`/api/rag/${repoId}/ask`, { ...queryBody(), question: prompt });
      setSources(result.sources);
      setTurns((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: result.answer,
          mode: result.generation_mode,
          tookMs: result.took_ms,
          sourceCount: result.retrieval_count,
          gate: result.answer_gate?.decision,
          gateReason: result.answer_gate?.reason,
          model: result.model
        }
      ]);
    } catch (reason) {
      setError(errorMessage(reason));
      setTurns((current) => [...current, { id: crypto.randomUUID(), role: "assistant", content: "请求失败，请检查后端配置后重试。", mode: "no_evidence" }]);
    } finally {
      setBusy(null);
    }
  }

  async function searchOnly() {
    if (!repoId || !question.trim() || busy) return;
    setBusy("search");
    setError(null);
    try {
      const result = await apiPost<RAGSearch>(`/api/rag/${repoId}/search`, queryBody());
      setSources(result.results);
      setNotice(`召回 ${result.result_count} 条证据，耗时 ${result.took_ms} ms。`);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(null);
    }
  }

  const vectorAvailable = status?.vector_store?.available !== false && status?.vector_store?.status !== "degraded";

  return (
    <>
      <PageHeader
        eyebrow="KNOWLEDGE & CONTEXT"
        title="RAG 工作室"
        description="在仓库隔离的知识库中上传资料、运行真实检索，并基于证据获得带引用的回答。"
        actions={
          <>
            <Select value={repoId} onChange={(event) => { setRepoId(event.target.value); setGlobalRepoId(event.target.value); resetConversation(); }} className="w-52" aria-label="选择项目">
              {repos.length === 0 && <option value="">暂无项目</option>}
              {repos.map((repo) => <option key={repo.id} value={repo.id}>{repo.full_name}</option>)}
            </Select>
            {repoId && <Link href={`/knowledge/${repoId}`}><Button variant="secondary" size="lg">管理项目知识</Button></Link>}
            <IconButton label="刷新" icon={RefreshCw} onClick={() => repoId && void loadKnowledge(repoId)} />
          </>
        }
      >
        <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-5">
          <StatusTile label="资料" value={`${status?.source_count ?? 0} 份`} />
          <StatusTile label="切片" value={`${formatNumber(status?.document_count ?? 0)} 条`} />
          <StatusTile label="Embedding" value={status ? `${status.embedding.provider ?? "-"} · ${status.embedding.dimensions ?? "-"}d` : "—"} tone={status ? "neutral" : "warning"} />
          <StatusTile label="向量索引" value={status?.vector_store ? `${status.vector_store.backend ?? "vector"} · ${vectorAvailable ? status.vector_store.status ?? "ready" : "degraded"}` : "—"} tone={vectorAvailable ? "success" : "warning"} />
          <StatusTile label="生成" value={status?.generation.llm_configured ? status.generation.model ?? "LLM" : "本地证据模式"} tone={status?.generation.llm_configured ? "brand" : "warning"} />
        </div>
      </PageHeader>

      {(error || notice) && (
        <div className="border-b border-border bg-surface px-4 py-2">
          {error ? <ErrorState message={error} onRetry={() => setError(null)} /> : <InlineNotice>{notice}</InlineNotice>}
        </div>
      )}

      <div className="grid min-h-0 flex-1 overflow-y-auto scroll-thin lg:grid-cols-[280px_minmax(0,1fr)_340px] lg:overflow-hidden">
        <aside className="flex min-h-[320px] flex-col border-b border-border bg-surface lg:min-h-0 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground"><Database className="h-3.5 w-3.5 text-brand" /> 知识库</div>
            <div className="flex items-center gap-0.5">
              <IconButton label="重建向量索引" icon={RefreshCw} size="sm" onClick={() => void reindex()} disabled={!repoId || busy === "reindex"} className={busy === "reindex" ? "animate-spin" : undefined} />
              <IconButton label="上传资料" icon={Upload} size="sm" onClick={() => fileInput.current?.click()} disabled={!repoId || busy === "upload"} />
            </div>
          </div>
          <div className="border-b border-border p-2.5">
            <input ref={fileInput} type="file" accept={(status?.supported_files ?? [".txt", ".md", ".pdf", ".docx", ".json", ".csv", ".log"]).join(",")} className="hidden" onChange={(event) => void uploadFile(event.target.files?.[0])} />
            <button
              type="button"
              disabled={!repoId || busy === "upload"}
              onClick={() => fileInput.current?.click()}
              className="flex h-16 w-full flex-col items-center justify-center rounded-md border border-dashed border-border-strong bg-sunken/40 text-xs text-muted transition hover:border-brand/40 hover:bg-brand-50/40 disabled:opacity-50"
            >
              {busy === "upload" ? <LoaderCircle className="h-4 w-4 animate-spin text-brand" /> : <Upload className="h-4 w-4 text-brand" />}
              <span className="mt-1">{busy === "upload" ? "解析与入库中…" : "上传资料"}</span>
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto scroll-thin p-2.5">
            {knowledge.length === 0 && <EmptyState icon={FileText} title="知识库为空" description="上传资料后即可检索。" className="min-h-32" />}
            {knowledge.map((item) => (
              <div key={`${item.source_type}:${item.id}`} className="group rounded-md border border-border bg-surface p-2.5">
                <div className="flex items-start gap-1.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-foreground" title={item.title}>{item.title}</div>
                    <div className="mt-0.5 text-2xs text-faint">{sourceLabel(item.source_type)} · {item.chunk_count} 切片</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void removeKnowledge(item)}
                    disabled={busy === `delete:${item.id}`}
                    className="rounded p-1 text-faint opacity-0 transition hover:bg-danger/10 hover:text-danger group-hover:opacity-100"
                    title="删除资料"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
                <p className="mt-1.5 line-clamp-3 text-2xs leading-4 text-muted">{item.content_preview}</p>
              </div>
            ))}
          </div>
          <div className="border-t border-border px-3 py-2 text-2xs text-faint">
            {currentRepo?.full_name ?? "未选择项目"} · 数据按仓库隔离
          </div>
        </aside>

        <main className="flex min-h-[520px] min-w-0 flex-col bg-canvas lg:min-h-0">
          <div className="flex items-center justify-between border-b border-border bg-surface px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground"><Sparkles className="h-3.5 w-3.5 text-brand" /> 知识问答</div>
            {turns.length > 0 && (
              <button type="button" onClick={resetConversation} className="inline-flex items-center gap-1 text-2xs text-faint hover:text-foreground">
                <X className="h-3 w-3" /> 清空会话
              </button>
            )}
          </div>

          <div ref={qaScrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto scroll-thin px-4 py-4">
            {turns.length === 0 && (
              <div className="mx-auto flex max-w-xl flex-col items-center py-10 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface">
                  <BookOpen className="h-6 w-6 text-brand" />
                </span>
                <h2 className="mt-3 text-lg font-semibold text-foreground">基于证据回答项目问题</h2>
                <p className="mt-1 text-xs leading-5 text-muted">
                  {status?.document_count ? "输入问题开始检索。回答会附带可追溯的引用；证据不足时会明确告知。" : "上传资料后开始提问。"}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                  {["这个项目的核心架构是什么？", "认证与权限是如何实现的？", "最近有哪些已知风险？"].map((prompt) => (
                    <button key={prompt} type="button" onClick={() => setQuestion(prompt)} className="rounded-full border border-border bg-surface px-2.5 py-1 text-2xs text-muted hover:border-brand/30 hover:text-brand">
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {turns.map((turn) =>
              turn.role === "user" ? (
                <div key={turn.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-lg rounded-tr-sm border border-border bg-sunken px-3 py-2 text-sm leading-6 text-foreground">{turn.content}</div>
                </div>
              ) : (
                <div key={turn.id} className="flex gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand"><Sparkles className="h-3.5 w-3.5" /></span>
                  <div className="min-w-0 flex-1">
                    <Markdown content={turn.content} />
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-2xs text-faint">
                      {turn.gate && (
                        <Badge tone={turn.gate === "answer" ? "success" : turn.gate === "conflict" ? "danger" : "warning"}>
                          {turn.gate === "answer"
                            ? "证据充足"
                            : turn.gate === "ask_clarification"
                              ? "需要补充范围"
                              : turn.gate === "conflict"
                                ? "证据冲突"
                                : "证据不足"}
                        </Badge>
                      )}
                      <Badge tone={turn.mode === "llm" ? "success" : turn.mode === "extractive" ? "warning" : "neutral"}>
                        {turn.mode === "llm" ? "LLM 生成" : turn.mode === "extractive" ? "证据提取" : "未生成完整回答"}
                      </Badge>
                      <span>{turn.sourceCount ?? 0} 个引用</span>
                      {typeof turn.tookMs === "number" && <span>{turn.tookMs} ms</span>}
                      {turn.model && <span className="font-mono">{turn.model}</span>}
                    </div>
                    {turn.gateReason && <p className="mt-1 text-2xs leading-5 text-faint">Answer Gate：{turn.gateReason}</p>}
                  </div>
                </div>
              )
            )}
            {busy === "ask" && (
              <div className="flex items-center gap-2 text-xs text-muted"><LoaderCircle className="h-3.5 w-3.5 animate-spin text-brand" /> 正在检索并生成回答…</div>
            )}
          </div>

          <div className="border-t border-border bg-surface p-2.5">
            <TextArea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void ask();
                }
              }}
              placeholder="向当前知识库提问…"
              rows={3}
              className="min-h-16"
            />
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Select value={sourceType} onChange={(event) => setSourceType(event.target.value)} className="h-7 w-auto text-2xs" aria-label="资料类型">
                <option value="">全部资料</option>
                {availableSourceTypes.map((type) => <option key={type} value={type}>{sourceLabel(type)}</option>)}
              </Select>
              <Select value={String(topK)} onChange={(event) => setTopK(Number(event.target.value))} className="h-7 w-auto text-2xs" aria-label="Top K">
                {[3, 5, 8, 10].map((value) => <option key={value} value={value}>Top K {value}</option>)}
              </Select>
              <div className="flex-1" />
              <Button size="sm" variant="secondary" onClick={() => void searchOnly()} disabled={!repoId || !question.trim() || Boolean(busy)}>
                <Search className="h-3.5 w-3.5" /> 只检索
              </Button>
              <Button size="sm" variant="primary" onClick={() => void ask()} disabled={!repoId || !question.trim() || Boolean(busy)}>
                {busy === "ask" ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                提问
              </Button>
            </div>
          </div>
        </main>

        <aside className="flex min-h-[320px] flex-col border-t border-border bg-surface lg:min-h-0 lg:border-l lg:border-t-0">
          <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground"><Layers3 className="h-3.5 w-3.5 text-brand" /> 检索证据</div>
            <span className="text-2xs text-faint">{sources.length} 条</span>
          </div>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto scroll-thin p-2.5">
            {sources.length === 0 && <EmptyState icon={Search} title="暂无检索结果" description="提问或运行只检索后展示证据。" className="min-h-32" />}
            {sources.map((source) => (
              <article key={`${source.document_id}:${source.citation}`} className="rounded-md border border-border bg-surface p-2.5">
                <div className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-brand text-2xs font-semibold text-white dark:text-[#0b0c10]">{source.citation}</span>
                  <div className="min-w-0 flex-1">
                    <h2 className="break-words text-xs font-medium leading-5 text-foreground">{source.title}</h2>
                    <div className="mt-0.5 text-2xs text-faint">{sourceLabel(source.source_type)} · {(source.score * 100).toFixed(1)}%</div>
                  </div>
                </div>
                <div className="mt-1.5"><ScoreBar value={source.score} /></div>
                <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap text-2xs leading-4 text-muted">{source.snippet}</p>
                {Boolean(source.metadata.filename || source.metadata.path) && (
                  <div className="mt-1.5 break-all border-t border-border pt-1.5 text-2xs text-faint">{String(source.metadata.filename ?? source.metadata.path)}</div>
                )}
              </article>
            ))}
          </div>
        </aside>
      </div>
    </>
  );
}

function StatusTile({ label, value, tone = "neutral" }: { label: string; value: string; tone?: "neutral" | "success" | "warning" | "brand" }) {
  return (
    <div className="min-w-0 rounded-md border border-border bg-surface px-2.5 py-1.5">
      <div className="text-2xs text-faint">{label}</div>
      <div className={cn("mt-0.5 truncate text-xs font-semibold", tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : tone === "brand" ? "text-brand" : "text-foreground")} title={value}>{value}</div>
    </div>
  );
}

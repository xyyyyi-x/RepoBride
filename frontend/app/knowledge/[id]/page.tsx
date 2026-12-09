"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Database,
  FileSearch,
  FileText,
  History,
  Layers3,
  LoaderCircle,
  Play,
  Plus,
  RotateCcw,
  Save,
  Settings,
  Sparkles,
  TestTube2,
  Upload,
  X
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { RetrievalSettings } from "@/components/rag/retrieval-settings";
import {
  Badge,
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  IconButton,
  InlineNotice,
  Input,
  PageHeader,
  Panel,
  ScoreBar,
  StatTile,
  TextArea,
  cn,
  type Tone
} from "@/components/ui";
import { apiGet, apiPatch, apiPost, apiUpload } from "@/lib/api";
import {
  formatBytes,
  formatDate,
  formatNumber,
  statusLabel,
  type KnowledgeBase,
  type KnowledgeChunk,
  type KnowledgeConfig,
  type KnowledgeDocument,
  type ModelCatalog,
  type RetrievalHistory,
  type RetrievalResponse
} from "@/lib/rag";

type Tab = "documents" | "retrieval" | "settings";

const tabs: Array<{ value: Tab; label: string; icon: typeof FileText }> = [
  { value: "documents", label: "文档", icon: FileText },
  { value: "retrieval", label: "召回测试", icon: TestTube2 },
  { value: "settings", label: "设置", icon: Settings }
];

const pipelineStageLabel: Record<string, string> = {
  vector_recall: "向量召回",
  keyword_recall: "BM25 召回",
  weighted_fusion: "加权融合",
  single_retriever_selection: "单路候选",
  deduplication_and_parent_aggregation: "去重聚合",
  rerank: "重排",
  parent_expansion: "父级扩展",
  score_threshold: "分数门槛",
  context_compression: "证据压缩",
  answer_gate: "回答判断"
};

const answerGateLabel: Record<string, string> = {
  answer: "证据充足",
  ask_clarification: "需要补充范围",
  insufficient_evidence: "证据不足",
  conflict: "证据冲突"
};

function documentTone(status: KnowledgeDocument["status"]): Tone {
  if (status === "completed") return "success";
  if (status === "failed") return "danger";
  return "info";
}

export default function KnowledgeBaseDetailPage() {
  const id = String(useParams<{ id: string }>().id);
  const fileInput = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tab>("documents");
  const [knowledge, setKnowledge] = useState<KnowledgeBase | null>(null);
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [catalog, setCatalog] = useState<ModelCatalog | null>(null);
  const [config, setConfig] = useState<KnowledgeConfig | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<KnowledgeDocument | null>(null);
  const [chunks, setChunks] = useState<KnowledgeChunk[]>([]);
  const [chunkLoading, setChunkLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [retrieval, setRetrieval] = useState<RetrievalResponse | null>(null);
  const [history, setHistory] = useState<RetrievalHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [base, docs, models] = await Promise.all([
      apiGet<KnowledgeBase>(`/api/rag/repositories/${id}`),
      apiGet<KnowledgeDocument[]>(`/api/rag/repositories/${id}/documents`),
      apiGet<ModelCatalog>("/api/rag/models")
    ]);
    setKnowledge(base);
    setDocuments(docs);
    setCatalog(models);
    setConfig(base.config);
  }, [id]);

  const loadHistory = useCallback(() => {
    apiGet<RetrievalHistory[]>(`/api/rag/repositories/${id}/retrieval-tests`).then(setHistory).catch(() => null);
  }, [id]);

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("tab");
    if (initial === "retrieval" || initial === "settings") setTab(initial);
    load()
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setLoading(false));
    loadHistory();
  }, [load, loadHistory]);

  useEffect(() => {
    if (!documents.some((item) => !["completed", "failed"].includes(item.status))) return;
    const timer = window.setInterval(() => load().catch(() => null), 1000);
    return () => window.clearInterval(timer);
  }, [documents, load]);

  function changeTab(next: Tab) {
    setTab(next);
    window.history.replaceState(null, "", `${window.location.pathname}?tab=${next}`);
  }

  async function uploadFiles(list: FileList | null) {
    if (!list?.length) return;
    setUploading(true);
    setError("");
    setMessage("");
    try {
      for (const file of Array.from(list)) {
        const form = new FormData();
        form.append("file", file);
        await apiUpload<KnowledgeDocument>(`/api/rag/repositories/${id}/documents`, form);
      }
      setMessage(`已提交 ${list.length} 个文件，正在解析、分段并建立索引。`);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "上传失败");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function openChunks(document: KnowledgeDocument) {
    if (document.status !== "completed") return;
    setSelectedDocument(document);
    setChunks([]);
    setChunkLoading(true);
    try {
      setChunks(await apiGet<KnowledgeChunk[]>(`/api/rag/repositories/${id}/documents/${document.id}/chunks`));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "读取分段失败");
    } finally {
      setChunkLoading(false);
    }
  }

  async function retry(document: KnowledgeDocument) {
    try {
      await apiPost(`/api/rag/repositories/${id}/documents/${document.id}/retry`, {});
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "重试失败");
    }
  }

  async function runRetrieval() {
    if (!query.trim() || !config) return;
    setTesting(true);
    setError("");
    try {
      const result = await apiPost<RetrievalResponse>(`/api/rag/repositories/${id}/retrieval-tests`, {
        query: query.trim(),
        top_k: config.top_k,
        retrieval_method: config.retrieval_method,
        rerank_enabled: config.rerank_enabled,
        score_threshold_enabled: config.score_threshold_enabled,
        score_threshold: config.score_threshold
      });
      setRetrieval(result);
      loadHistory();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "召回测试失败");
    } finally {
      setTesting(false);
    }
  }

  async function saveSettings() {
    if (!config || !knowledge) return;
    setSaving(true);
    setMessage("");
    setError("");
    const reindexNeeded = config.embedding_model !== knowledge.config.embedding_model || config.embedding_provider !== knowledge.config.embedding_provider;
    try {
      const updated = await apiPatch<KnowledgeBase>(`/api/rag/repositories/${id}/config`, config);
      setKnowledge(updated);
      setConfig(updated.config);
      if (reindexNeeded && updated.chunk_count) {
        await apiPost(`/api/rag/${id}/reindex`, {});
        setMessage("设置已保存，现有分段已重新向量化。日常修改分段长度只会影响新上传文档。");
      } else {
        setMessage("设置已保存。");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center gap-2 text-sm text-muted">
        <LoaderCircle className="h-4 w-4 animate-spin text-brand" /> 正在加载项目知识…
      </div>
    );
  }
  if (!knowledge || !config) {
    return <div className="p-6"><ErrorState message={error || "未找到仓库知识库"} /></div>;
  }

  const embeddingReady = knowledge.runtime.embedding.available;
  const rerankReady = knowledge.runtime.rerank.available;

  return (
    <>
      <PageHeader
        eyebrow="KNOWLEDGE BASE"
        title={knowledge.name}
        description={`${knowledge.full_name} · 独立的分段、Embedding 与检索配置`}
        actions={
          <>
            <Link href="/knowledge"><Button variant="secondary" size="lg"><ArrowLeft className="h-4 w-4" /> 返回知识库</Button></Link>
            <Button variant="primary" size="lg" onClick={() => fileInput.current?.click()} disabled={uploading}>
              {uploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {uploading ? "上传中…" : "添加文件"}
            </Button>
          </>
        }
      >
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-5">
          <StatTile label="文档" value={formatNumber(knowledge.document_count)} icon={FileText} />
          <StatTile label="分段" value={formatNumber(knowledge.chunk_count)} icon={Layers3} />
          <StatTile label="字符数" value={formatNumber(knowledge.character_count)} icon={BookOpen} />
          <StatTile label="Embedding" value={embeddingReady ? "就绪" : "不可用"} hint={`${knowledge.runtime.embedding.provider} · ${knowledge.config.embedding_dimensions}d`} tone={embeddingReady ? "success" : "warning"} />
          <StatTile label="Rerank" value={rerankReady ? "就绪" : knowledge.runtime.rerank.fallback === "heuristic" ? "启发式" : "不可用"} tone={rerankReady ? "success" : "warning"} />
        </div>
      </PageHeader>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside className="hidden w-[196px] shrink-0 flex-col border-r border-border bg-surface p-3 md:flex">
          <nav className="space-y-1">
            {tabs.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => changeTab(item.value)}
                  className={cn(
                    "flex h-9 w-full items-center gap-2 rounded-md px-2.5 text-sm transition",
                    tab === item.value ? "bg-brand-50 font-medium text-brand" : "text-muted hover:bg-sunken hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" /> {item.label}
                </button>
              );
            })}
          </nav>
          <div className="mt-5 border-t border-border pt-3 text-2xs leading-5 text-faint">
            <div className="font-medium text-muted">运行状态</div>
            <div className="mt-2 flex items-center gap-1.5">
              <span className={cn("h-1.5 w-1.5 rounded-full", embeddingReady ? "bg-success" : "bg-warning")} />
              {knowledge.runtime.embedding.available ? `${knowledge.runtime.embedding.provider} 就绪` : `${knowledge.runtime.embedding.provider} 不可用`}
            </div>
            <div className="mt-1.5 flex items-center gap-1.5">
              <span className={cn("h-1.5 w-1.5 rounded-full", rerankReady ? "bg-success" : "bg-warning")} />
              {knowledge.runtime.rerank.available ? `${knowledge.runtime.rerank.provider} 就绪` : knowledge.runtime.rerank.fallback === "heuristic" ? "启发式重排" : `${knowledge.runtime.rerank.provider} 不可用`}
            </div>
            <div className="mt-3 border-t border-border pt-3">
              <div>检索方式：{knowledge.config.retrieval_method}</div>
              <div>Top K：{knowledge.config.top_k}</div>
              <div>更新：{formatDate(knowledge.updated_at)}</div>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 overflow-y-auto scroll-thin p-4 lg:p-6">
          <div className="mb-3 flex gap-1 overflow-x-auto md:hidden">
            {tabs.map((item) => (
              <Button key={item.value} size="sm" variant={tab === item.value ? "primary" : "secondary"} onClick={() => changeTab(item.value)}>
                {item.label}
              </Button>
            ))}
          </div>

          <div className="mx-auto max-w-6xl space-y-4">
            {error && <ErrorState message={error} onRetry={() => setError("")} />}
            {message && <InlineNotice>{message}</InlineNotice>}

            <input
              ref={fileInput}
              type="file"
              multiple
              accept=".txt,.md,.markdown,.pdf,.docx,.json,.csv,.log"
              className="hidden"
              onChange={(event) => void uploadFiles(event.target.files)}
            />

            {tab === "documents" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="text-md font-semibold text-foreground">文档</h2>
                    <p className="mt-0.5 text-xs text-muted">查看解析状态与真实分段内容。处理中的文档会自动轮询刷新。</p>
                  </div>
                  <Button variant="primary" onClick={() => fileInput.current?.click()} disabled={uploading}>
                    {uploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                    添加文件
                  </Button>
                </div>

                <Panel padded={false} className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-xs">
                      <thead className="border-b border-border bg-sunken/60 text-2xs uppercase tracking-wide text-faint">
                        <tr>
                          <th className="px-3 py-2 font-medium">名称</th>
                          <th className="px-3 py-2 font-medium">状态</th>
                          <th className="px-3 py-2 font-medium">分段</th>
                          <th className="px-3 py-2 font-medium">字符数</th>
                          <th className="px-3 py-2 font-medium">上传时间</th>
                          <th className="px-3 py-2 font-medium" />
                        </tr>
                      </thead>
                      <tbody>
                        {documents.map((document) => (
                          <tr
                            key={document.id}
                            className={cn("border-b border-border last:border-b-0", document.status === "completed" && "cursor-pointer hover:bg-sunken/60")}
                            onClick={() => void openChunks(document)}
                          >
                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-2">
                                <FileText className="h-3.5 w-3.5 shrink-0 text-brand" />
                                <span className="max-w-[360px] truncate font-medium text-foreground">{document.name}</span>
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <Badge tone={documentTone(document.status)} dot>{statusLabel[document.status]}</Badge>
                            </td>
                            <td className="px-3 py-2.5 text-muted">{formatNumber(document.chunk_count)}</td>
                            <td className="px-3 py-2.5 text-muted">{formatNumber(document.character_count)}</td>
                            <td className="px-3 py-2.5 text-faint">{formatDate(document.created_at)}</td>
                            <td className="px-3 py-2.5 text-right">
                              {document.status === "failed" ? (
                                <button type="button" onClick={(event) => { event.stopPropagation(); void retry(document); }} className="inline-flex items-center gap-1 text-2xs font-medium text-danger hover:underline">
                                  <RotateCcw className="h-3 w-3" /> 重试
                                </button>
                              ) : document.status === "completed" ? (
                                <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                              ) : (
                                <LoaderCircle className="ml-auto h-3.5 w-3.5 animate-spin text-info" />
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {documents.length === 0 && (
                    <div className="px-4 py-14 text-center">
                      <p className="text-xs text-muted">还没有上传的知识文件。</p>
                      <p className="mt-1 text-2xs text-faint">项目文档、清单与记忆由仓库同步/记忆索引生成，可在 RAG 工作室查看与检索。</p>
                    </div>
                  )}
                </Panel>
              </div>
            )}

            {tab === "retrieval" && (
              <div className="space-y-3">
                <div>
                  <h2 className="text-md font-semibold text-foreground">召回测试</h2>
                  <p className="mt-0.5 text-xs text-muted">输入真实问题，观察召回分段、分数、检索流水线与 Answer Gate 判断。</p>
                </div>

                {!embeddingReady && (
                  <InlineNotice tone="warning">
                    当前 Embedding 模型不可用，召回会使用降级检索。结果不能被当作完整体检向量 RAG 能力。
                  </InlineNotice>
                )}

                <div className="grid gap-4 xl:grid-cols-[minmax(320px,0.7fr)_minmax(0,1.3fr)]">
                  <div className="space-y-3">
                    <Panel>
                      <h3 className="text-xs font-semibold text-foreground">查询</h3>
                      <TextArea
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        onKeyDown={(event) => {
                          if ((event.ctrlKey || event.metaKey) && event.key === "Enter") void runRetrieval();
                        }}
                        maxLength={250}
                        placeholder="例如：认证模块使用什么 Token 方案？"
                        className="mt-2 min-h-32"
                      />
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-2xs text-faint">{query.length} / 250 · Ctrl + Enter 运行</span>
                        <Button variant="primary" size="sm" onClick={() => void runRetrieval()} disabled={!query.trim() || testing}>
                          {testing ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                          {testing ? "检索中" : "运行测试"}
                        </Button>
                      </div>
                    </Panel>

                    <Panel>
                      <div className="flex items-center justify-between">
                        <h3 className="flex items-center gap-1.5 text-xs font-semibold text-foreground"><History className="h-3.5 w-3.5 text-brand" /> 测试记录</h3>
                        <span className="text-2xs text-faint">最近 {history.length} 条</span>
                      </div>
                      <div className="mt-2 divide-y divide-border">
                        {history.slice(0, 8).map((item) => (
                          <button key={item.id} type="button" onClick={() => setQuery(item.query)} className="block w-full py-2 text-left">
                            <div className="truncate text-xs text-foreground">{item.query}</div>
                            <div className="mt-0.5 flex gap-2 text-2xs text-faint"><span>{item.result_count} 条</span><span>{item.took_ms} ms</span><span>{formatDate(item.created_at)}</span></div>
                          </button>
                        ))}
                        {!history.length && <p className="py-6 text-center text-2xs text-faint">暂无测试记录</p>}
                      </div>
                    </Panel>
                  </div>

                  <div className="space-y-3">
                    {retrieval ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-xs font-semibold text-foreground">召回结果</h3>
                          <span className="text-2xs text-faint">{retrieval.result_count} 条 · {retrieval.took_ms} ms</span>
                        </div>

                        {retrieval.retrieval_config.pipeline?.stages?.length ? (
                          <Panel>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-medium text-foreground">检索流水线</span>
                              <Badge tone={retrieval.retrieval_config.answer_gate?.decision === "answer" ? "success" : "warning"}>
                                {answerGateLabel[String(retrieval.retrieval_config.answer_gate?.decision ?? "")] ?? "等待判断"}
                              </Badge>
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-1">
                              {retrieval.retrieval_config.pipeline.stages.map((stage, index) => {
                                const name = String(stage.name ?? "unknown");
                                const outputCount = stage.output_count ?? stage.candidate_count;
                                return (
                                  <span key={`${name}-${index}`} className="inline-flex items-center gap-1">
                                    {index > 0 && <span className="text-faint">→</span>}
                                    <span className="rounded border border-border bg-sunken px-1.5 py-0.5 text-2xs text-muted">
                                      {pipelineStageLabel[name] ?? name}{typeof outputCount === "number" ? ` · ${outputCount}` : ""}
                                    </span>
                                  </span>
                                );
                              })}
                            </div>
                            {retrieval.retrieval_config.answer_gate?.reason && <p className="mt-2 text-2xs leading-5 text-muted">{retrieval.retrieval_config.answer_gate.reason}</p>}
                          </Panel>
                        ) : null}

                        <div className="space-y-2">
                          {retrieval.results.map((result, index) => (
                            <Panel key={`${result.document_id}-${index}`}>
                              <div className="flex items-start gap-2">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-brand-50 text-2xs font-semibold text-brand">{index + 1}</span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-start justify-between gap-2">
                                    <h4 className="truncate text-xs font-medium text-foreground">{result.title}</h4>
                                    <Badge tone={result.score >= 0.8 ? "success" : result.score >= 0.5 ? "warning" : "neutral"}>{result.score.toFixed(3)}</Badge>
                                  </div>
                                  <div className="mt-0.5 truncate text-2xs text-faint">{String(result.metadata.filename ?? result.source_type)}</div>
                                  <div className="mt-2"><ScoreBar value={result.score} /></div>
                                  <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap text-xs leading-5 text-muted">{result.snippet}</p>
                                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-border pt-2 text-2xs text-faint">
                                    <span>分段 #{String(result.metadata.chunk_index ?? index + 1)}</span>
                                    <span>{result.snippet.length} 字符</span>
                                    <span>{String(result.retrieval.rerank_mode ?? result.retrieval.mode ?? "retrieval")}</span>
                                  </div>
                                </div>
                              </div>
                            </Panel>
                          ))}
                          {retrieval.results.length === 0 && (
                            <EmptyState icon={FileSearch} title="没有分段通过检索条件" description="可以降低 Score 阈值、切换检索方式或补充知识文档后重试。" />
                          )}
                        </div>
                      </>
                    ) : (
                      <EmptyState icon={FileSearch} title="等待召回测试" description="输入问题后运行测试，这里会展示真实召回分段、相关性分数与检索流水线。" className="min-h-80" />
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === "settings" && (
              <div className="max-w-3xl space-y-3">
                <div>
                  <h2 className="text-md font-semibold text-foreground">知识库设置</h2>
                  <p className="mt-0.5 text-xs text-muted">控制后续入库、召回测试与重排使用的模型和参数。</p>
                </div>
                <Panel>
                  <RetrievalSettings value={config} catalog={catalog} onChange={setConfig} />
                  {message && <div className="mt-4"><InlineNotice>{message}</InlineNotice></div>}
                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                    <span className="text-2xs text-faint">修改 Embedding 模型会触发已有分段重建向量。</span>
                    <Button variant="primary" onClick={() => void saveSettings()} disabled={saving || config.chunk_overlap >= config.chunk_size}>
                      {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      {saving ? "保存中" : "保存设置"}
                    </Button>
                  </div>
                </Panel>
              </div>
            )}
          </div>
        </main>
      </div>

      <Drawer
        open={Boolean(selectedDocument)}
        onClose={() => setSelectedDocument(null)}
        title={selectedDocument?.name ?? "分段"}
        description={selectedDocument ? `${selectedDocument.chunk_count} 个分段 · ${formatBytes(selectedDocument.file_size)}` : undefined}
        width="max-w-2xl"
      >
        <div className="space-y-2">
          {chunkLoading && (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted">
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> 正在读取分段…
            </div>
          )}
          {chunks.map((chunk) => (
            <article key={chunk.id} className="rounded-md border border-border bg-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-2xs font-semibold text-brand">分段 #{chunk.position}</span>
                <span className="text-2xs text-faint">{chunk.character_count} 字符</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-muted">{chunk.content}</p>
            </article>
          ))}
          {!chunkLoading && chunks.length === 0 && <div className="py-10 text-center text-xs text-faint">没有分段数据。</div>}
        </div>
      </Drawer>
    </>
  );
}

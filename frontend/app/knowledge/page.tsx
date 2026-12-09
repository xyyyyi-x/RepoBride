"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Boxes, Database, FileText, Layers3, LoaderCircle, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  PageBody,
  PageHeader,
  Panel,
  StatTile
} from "@/components/ui";
import { apiGet } from "@/lib/api";
import { formatDate, formatNumber, type KnowledgeBase } from "@/lib/rag";
import { cn } from "@/lib/utils";

export default function KnowledgePage() {
  const [items, setItems] = useState<KnowledgeBase[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      setItems(await apiGet<KnowledgeBase[]>("/api/rag/repositories"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "读取知识库失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const visible = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return items.filter((item) => !normalized || `${item.name} ${item.full_name} ${item.description}`.toLowerCase().includes(normalized));
  }, [items, query]);

  const documents = items.reduce((sum, item) => sum + item.document_count, 0);
  const chunks = items.reduce((sum, item) => sum + item.chunk_count, 0);
  const ready = items.filter((item) => item.runtime.embedding.available).length;

  return (
    <>
      <PageHeader
        eyebrow="KNOWLEDGE & CONTEXT"
        title="项目知识"
        description="每个仓库拥有独立的文档、分段、Embedding、向量索引与检索配置。"
        actions={
          <>
            <Link href="/rag">
              <Button variant="secondary" size="lg"><Boxes className="h-4 w-4" /> RAG 工作室</Button>
            </Link>
            <Link href="/repos">
              <Button variant="primary" size="lg"><Database className="h-4 w-4" /> 连接仓库</Button>
            </Link>
          </>
        }
      >
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <StatTile label="知识库" value={items.length} icon={BookOpen} />
          <StatTile label="文档" value={formatNumber(documents)} icon={FileText} />
          <StatTile label="分段" value={formatNumber(chunks)} icon={Layers3} />
          <StatTile label="Embedding 就绪" value={`${ready}/${items.length}`} icon={Database} tone={ready === items.length && items.length > 0 ? "success" : "warning"} />
        </div>
      </PageHeader>

      <PageBody>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索仓库知识库" className="pl-8" />
            </div>
            <span className="text-2xs text-faint">文档、状态与模型信息来自真实知识库配置</span>
          </div>

          {error && <ErrorState message={error} onRetry={() => void load()} />}
          {loading && items.length === 0 && (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
              <LoaderCircle className="h-4 w-4 animate-spin text-brand" /> 正在读取知识库…
            </div>
          )}

          {!loading && visible.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={query ? "没有匹配的知识库" : "还没有项目知识库"}
              description={query ? "换个名称或描述试试。" : "连接仓库后，上传 Markdown、PDF、DOCX 等资料即可为 Agent 建立项目知识。"}
              action={!query ? <Link href="/repos"><Button variant="primary">连接仓库</Button></Link> : undefined}
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {visible.map((item) => {
                const degraded = !item.runtime.embedding.available;
                return (
                  <Link key={item.id} href={`/knowledge/${item.id}`} className="group">
                    <article className="flex h-full flex-col rounded-lg border border-border bg-surface p-4 transition group-hover:border-brand/35 group-hover:shadow-card">
                      <div className="flex items-start gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand">
                          <BookOpen className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <h2 className="truncate text-sm font-semibold text-foreground">{item.name}</h2>
                          <p className="mt-0.5 truncate text-2xs text-faint">{item.full_name}</p>
                        </div>
                        <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-brand" />
                      </div>
                      <p className="mt-3 line-clamp-2 min-h-8 text-xs leading-5 text-muted">{item.description || "暂无描述"}</p>

                      <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
                        <div className="rounded bg-sunken px-1 py-1.5">
                          <div className="text-xs font-semibold text-foreground">{formatNumber(item.document_count)}</div>
                          <div className="text-2xs text-faint">文档</div>
                        </div>
                        <div className="rounded bg-sunken px-1 py-1.5">
                          <div className="text-xs font-semibold text-foreground">{formatNumber(item.chunk_count)}</div>
                          <div className="text-2xs text-faint">分段</div>
                        </div>
                        <div className="rounded bg-sunken px-1 py-1.5">
                          <div className="text-xs font-semibold text-foreground">{item.config.retrieval_method}</div>
                          <div className="text-2xs text-faint">检索</div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border pt-3 text-2xs">
                        {degraded ? <Badge tone="warning" dot>Embedding 降级</Badge> : <Badge tone="success" dot>模型就绪</Badge>}
                        <Badge tone="neutral">{item.config.embedding_model.split("/").pop()}</Badge>
                        <span className={cn("ml-auto", item.runtime.rerank.available ? "text-success" : "text-faint")}>
                          {item.runtime.rerank.available ? "Rerank 就绪" : item.runtime.rerank.fallback === "heuristic" ? "启发式重排" : "Rerank 不可用"}
                        </span>
                      </div>
                      <div className="mt-1.5 text-2xs text-faint">更新于 {formatDate(item.updated_at)}</div>
                    </article>
                  </Link>
                );
              })}
            </div>
          )}

          <Panel className="bg-sunken/40">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-2xs text-muted">
              <span className="inline-flex items-center gap-1.5"><Database className="h-3.5 w-3.5 text-brand" /> RAG 返回候选证据，实时状态仍以仓库数据为准。</span>
              <span className="inline-flex items-center gap-1.5"><Layers3 className="h-3.5 w-3.5 text-brand" /> 每个仓库的向量与文档严格隔离。</span>
              <span className="inline-flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5 text-brand" /> 修改 Embedding 模型后需要重建索引。</span>
            </div>
          </Panel>
        </div>
      </PageBody>
    </>
  );
}

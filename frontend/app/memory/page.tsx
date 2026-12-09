"use client";

import { Database, FileText, LoaderCircle, NotebookTabs, RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

import { useRepos } from "@/components/providers/repo-provider";
import { MemoryHubWorkspace } from "@/features/agent/components/memory-panel";
import type { KnowledgeItem, MemoryNote, MemoryStatus } from "@/features/agent/types";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  PageBody,
  PageHeader,
  Panel,
  StatTile,
  cn
} from "@/components/ui";
import { apiDelete, apiGet, apiPost, apiUpload } from "@/lib/api";

export default function MemoryPage() {
  const { selectedRepo, repos, setSelectedRepoId } = useRepos();
  const [knowledgeItems, setKnowledgeItems] = useState<KnowledgeItem[]>([]);
  const [notes, setNotes] = useState<MemoryNote[]>([]);
  const [draft, setDraft] = useState({ title: "", content: "" });
  const [memoryStatus, setMemoryStatus] = useState<MemoryStatus | null>(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const repoId = selectedRepo?.id;

  async function load() {
    if (!repoId) {
      setKnowledgeItems([]);
      setNotes([]);
      setMemoryStatus(null);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [items, status] = await Promise.all([
        apiGet<KnowledgeItem[]>(`/api/repos/${repoId}/knowledge`).catch(() => []),
        apiGet<MemoryStatus>(`/api/repos/${repoId}/memory/status`).catch(() => null)
      ]);
      setKnowledgeItems(items);
      setMemoryStatus(status);
      setNotes(
        items
          .filter((item) => item.source_type === "memory_note")
          .map((item) => ({ id: item.id, title: item.title, content: item.content_preview }))
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "读取记忆数据失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoId]);

  async function addNote() {
    if (!repoId || (!draft.title.trim() && !draft.content.trim())) return;
    try {
      await apiPost<KnowledgeItem>(`/api/repos/${repoId}/knowledge/notes`, {
        title: draft.title.trim(),
        content: draft.content.trim()
      });
      setDraft({ title: "", content: "" });
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "保存记忆失败");
    }
  }

  async function removeNote(noteId: string) {
    if (!repoId) return;
    try {
      await apiDelete(`/api/repos/${repoId}/knowledge/${noteId}?source_type=memory_note`);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "删除记忆失败");
    }
  }

  async function uploadFile(file: File) {
    if (!repoId) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      await apiUpload(`/api/repos/${repoId}/knowledge/upload`, form);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "上传失败");
    } finally {
      setUploading(false);
    }
  }

  async function removeKnowledgeItem(item: KnowledgeItem) {
    if (!repoId) return;
    try {
      await apiDelete(`/api/repos/${repoId}/knowledge/${item.id}?source_type=${encodeURIComponent(item.source_type)}`);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "删除知识条目失败");
    }
  }

  const vector = (memoryStatus?.vector ?? {}) as Record<string, unknown>;
  const index = (memoryStatus?.index ?? {}) as Record<string, unknown>;

  return (
    <>
      <PageHeader
        eyebrow="KNOWLEDGE & CONTEXT"
        title="记忆与上下文"
        description="管理项目长期记忆、召回记录、待确认知识与索引健康。记忆按仓库隔离，并参与 Agent 上下文组装。"
        actions={
          <>
            <select
              value={repoId ?? ""}
              onChange={(event) => setSelectedRepoId(event.target.value)}
              className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-foreground outline-none focus:border-brand/60"
              aria-label="选择仓库"
            >
              {repos.length === 0 && <option value="">暂无仓库</option>}
              {repos.map((repo) => <option key={repo.id} value={repo.id}>{repo.full_name}</option>)}
            </select>
            <Button variant="secondary" size="lg" onClick={() => void load()} disabled={!repoId || loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> 刷新
            </Button>
          </>
        }
      >
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <StatTile label="知识条目" value={knowledgeItems.length} icon={NotebookTabs} />
          <StatTile label="项目记忆" value={notes.length} icon={FileText} tone="brand" />
          <StatTile label="索引状态" value={String(index.status ?? "unknown")} icon={Database} tone={index.status === "ready" ? "success" : "warning"} />
          <StatTile label="向量后端" value={vector.backend ? `${String(vector.backend)} · ${String(vector.status ?? "unknown")}` : "未加载"} icon={Sparkles} />
        </div>
      </PageHeader>

      <PageBody>
        <div className="mx-auto max-w-5xl space-y-3">
          {error && <ErrorState message={error} onRetry={() => setError("")} />}
          {!selectedRepo ? (
            <EmptyState icon={NotebookTabs} title="未选择仓库" description="选择一个仓库后管理它的项目记忆与知识。" />
          ) : loading && knowledgeItems.length === 0 ? (
            <Panel><div className="flex items-center justify-center gap-2 py-10 text-xs text-muted"><LoaderCircle className="h-4 w-4 animate-spin" /> 正在读取记忆与索引…</div></Panel>
          ) : (
            <MemoryHubWorkspace
              repoId={repoId}
              notes={notes}
              draft={draft}
              knowledgeItems={knowledgeItems}
              uploading={uploading}
              onDraftChange={setDraft}
              onAddNote={() => void addNote()}
              onRemoveNote={(id) => void removeNote(id)}
              onUploadFile={(file) => void uploadFile(file)}
              onRemoveKnowledgeItem={(item) => void removeKnowledgeItem(item)}
              onRefreshKnowledge={() => void load()}
            />
          )}
          <div className="flex flex-wrap items-center gap-2 text-2xs text-faint">
            <Badge tone="neutral">按仓库隔离</Badge>
            <span>页面中的召回记录、待确认知识与索引状态均来自真实后端数据。</span>
          </div>
        </div>
      </PageBody>
    </>
  );
}

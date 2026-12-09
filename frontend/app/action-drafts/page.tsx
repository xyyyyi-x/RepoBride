"use client";

import {
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  LoaderCircle,
  RefreshCw,
  Send,
  ShieldAlert,
  X
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useRepos } from "@/components/providers/repo-provider";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Field,
  InlineNotice,
  Input,
  PageHeader,
  Panel,
  StatTile,
  TextArea,
  cn,
  type Tone
} from "@/components/ui";
import { apiGet, apiPost } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";

type ActionDraft = {
  id: string;
  repo_id: string;
  draft_type: string;
  target_type: string;
  title: string;
  content: string;
  risk_level: string;
  status: string;
  execution_result?: Record<string, unknown> | null;
  error_message?: string | null;
  created_at: string;
  executed_at?: string | null;
};

type AuditLog = {
  id: string;
  action: string;
  status: string;
  target_type?: string | null;
  target_id?: string | null;
  created_at: string;
};

const statusMeta: Record<string, { label: string; tone: Tone }> = {
  pending_confirmation: { label: "等待人工确认", tone: "warning" },
  executed: { label: "已确认并执行", tone: "success" },
  cancelled: { label: "已取消", tone: "neutral" },
  failed: { label: "执行失败", tone: "danger" }
};

export default function ActionDraftsPage() {
  const { selectedRepo, repos, setSelectedRepoId } = useRepos();
  const [drafts, setDrafts] = useState<ActionDraft[]>([]);
  const [audits, setAudits] = useState<AuditLog[]>([]);
  const [title, setTitle] = useState("发布检查报告");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [actingId, setActingId] = useState<string | null>(null);

  async function load(repoId = selectedRepo?.id) {
    if (!repoId) {
      setDrafts([]);
      setAudits([]);
      return;
    }
    setLoadingList(true);
    setError("");
    try {
      const [draftItems, auditItems] = await Promise.all([
        apiGet<ActionDraft[]>(`/api/action-drafts?repo_id=${repoId}`),
        apiGet<AuditLog[]>(`/api/action-drafts/audit-logs?repo_id=${repoId}`).catch(() => [])
      ]);
      setDrafts(draftItems);
      setAudits(auditItems);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "读取草稿失败");
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    void load(selectedRepo?.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRepo?.id]);

  async function createDraft() {
    if (!selectedRepo || !content.trim()) return;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      await apiPost<ActionDraft>("/api/action-drafts", {
        repo_id: selectedRepo.id,
        draft_type: "send_report",
        target_type: "repository",
        title: title.trim() || "发布检查报告",
        content,
        risk_level: "medium",
        metadata: { source: "manual_review" }
      });
      setContent("");
      setNotice("草稿已保存为待确认状态，不会直接写入外部系统。");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "创建草稿失败");
    } finally {
      setLoading(false);
    }
  }

  async function changeDraft(id: string, action: "confirm" | "cancel") {
    setActingId(id);
    setError("");
    setNotice("");
    try {
      await apiPost(`/api/action-drafts/${id}/${action}`, {});
      setNotice(action === "confirm" ? "已人工确认并执行，审计记录已写入。" : "草稿已取消。");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "操作失败");
    } finally {
      setActingId(null);
    }
  }

  const pendingCount = useMemo(() => drafts.filter((draft) => draft.status === "pending_confirmation").length, [drafts]);
  const executedCount = useMemo(() => drafts.filter((draft) => draft.status === "executed").length, [drafts]);

  return (
    <>
      <PageHeader
        eyebrow="DEVELOPMENT COLLABORATION"
        title="操作草稿"
        description="Agent 的外部写操作先落成可审查草稿；只有具备批准权限的人确认后，系统才执行并写入审计记录。"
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
            <Button variant="secondary" size="lg" onClick={() => void load(selectedRepo?.id)} disabled={!selectedRepo || loadingList}>
              <RefreshCw className={cn("h-4 w-4", loadingList && "animate-spin")} /> 刷新
            </Button>
          </>
        }
      >
        <div className="mt-4 grid grid-cols-3 gap-2">
          <StatTile label="全部草稿" value={drafts.length} icon={FileText} />
          <StatTile label="待确认" value={pendingCount} icon={Clock3} tone={pendingCount ? "warning" : "neutral"} />
          <StatTile label="已执行" value={executedCount} icon={CheckCircle2} tone="success" />
        </div>
      </PageHeader>

      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin p-4 lg:p-5">
        <div className="mx-auto max-w-6xl space-y-4">
          {error && <ErrorState message={error} onRetry={() => setError("")} />}
          {notice && <InlineNotice>{notice}</InlineNotice>}

          <div className="grid gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
            <div className="space-y-3">
              <Panel>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <ShieldAlert className="h-3.5 w-3.5 text-warning" /> 创建安全草稿
                </div>
                <p className="mt-1 text-2xs leading-4 text-muted">只保存建议内容，不会直接写入 GitHub 或外部系统。</p>
                <div className="mt-3 grid gap-3">
                  <Field label="标题">
                    <Input value={title} onChange={(event) => setTitle(event.target.value)} />
                  </Field>
                  <Field label="待审查内容" hint={`${content.length} 字符`}>
                    <TextArea value={content} onChange={(event) => setContent(event.target.value)} placeholder="输入准备发送的报告、评论或变更说明…" className="min-h-32" />
                  </Field>
                  <Button variant="primary" className="w-full" onClick={() => void createDraft()} disabled={!selectedRepo || !content.trim() || loading}>
                    {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                    {loading ? "保存中" : "保存为待确认草稿"}
                  </Button>
                </div>
              </Panel>

              <Panel>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground"><Send className="h-3.5 w-3.5 text-brand" /> 审计时间线</div>
                <div className="mt-3 space-y-0">
                  {audits.slice(0, 12).map((item, index) => (
                    <div key={item.id} className="relative flex gap-2.5 pb-3">
                      {index < Math.min(audits.length, 12) - 1 && <span className="absolute left-[5px] top-3 h-full w-px bg-border" />}
                      <span className={cn("relative mt-1 h-2.5 w-2.5 shrink-0 rounded-full border-2 border-surface", item.status === "success" ? "bg-success" : "bg-danger")} />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-foreground">{auditLabel(item.action)}</div>
                        <div className="mt-0.5 text-2xs text-faint">{item.status} · {formatDateTime(item.created_at)}</div>
                      </div>
                    </div>
                  ))}
                  {audits.length === 0 && <p className="text-xs text-faint">暂无审计记录。</p>}
                </div>
              </Panel>
            </div>

            <div className="space-y-3">
              {loadingList && drafts.length === 0 && (
                <div className="flex items-center justify-center gap-2 py-16 text-xs text-muted"><LoaderCircle className="h-4 w-4 animate-spin" /> 正在读取草稿…</div>
              )}
              {!loadingList && drafts.length === 0 && (
                <EmptyState icon={ShieldAlert} title="暂无安全草稿" description="在 Agent 工作台触发外部写操作，或在上方手动创建，待确认草稿会显示在这里。" />
              )}
              {drafts.map((draft) => {
                const meta = statusMeta[draft.status] ?? { label: draft.status, tone: "neutral" as Tone };
                return (
                  <Panel key={draft.id}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h2 className="text-sm font-semibold text-foreground">{draft.title || draft.draft_type}</h2>
                          <Badge tone={meta.tone} dot>{meta.label}</Badge>
                          <Badge tone={draft.risk_level === "high" ? "danger" : "neutral"}>{draft.risk_level === "high" ? "高风险" : "中低风险"}</Badge>
                        </div>
                        <div className="mt-1 text-2xs text-faint">{draft.draft_type} · {draft.target_type} · {formatDateTime(draft.created_at)}</div>
                      </div>
                      {draft.status === "pending_confirmation" && (
                        <div className="flex shrink-0 gap-1.5">
                          <Button size="sm" variant="primary" onClick={() => void changeDraft(draft.id, "confirm")} disabled={actingId === draft.id}>
                            <Check className="h-3.5 w-3.5" /> 确认执行
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => void changeDraft(draft.id, "cancel")} disabled={actingId === draft.id}>
                            <X className="h-3.5 w-3.5" /> 取消
                          </Button>
                        </div>
                      )}
                    </div>
                    <div className="mt-3 whitespace-pre-wrap rounded-md border-l-2 border-brand bg-sunken/60 px-3 py-2.5 text-xs leading-6 text-foreground">{draft.content}</div>
                    {draft.status === "executed" && (
                      <div className="mt-2 flex items-center gap-1.5 text-2xs text-success"><CheckCircle2 className="h-3.5 w-3.5" /> 人工确认完成，执行结果与操作者已写入审计记录。</div>
                    )}
                    {draft.error_message && <div className="mt-2 rounded bg-danger/10 px-2.5 py-1.5 text-xs text-danger">{draft.error_message}</div>}
                  </Panel>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function auditLabel(action: string) {
  if (action.startsWith("action_draft.confirm")) return "人工确认并执行草稿";
  if (action === "action_draft.create") return "创建待确认草稿";
  if (action === "action_draft.cancel") return "取消草稿";
  return action;
}

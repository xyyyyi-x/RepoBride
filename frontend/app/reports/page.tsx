"use client";

import { CalendarDays, FileBarChart, LoaderCircle, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useRepos } from "@/components/providers/repo-provider";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Markdown,
  PageBody,
  PageHeader,
  Panel,
  Select
} from "@/components/ui";
import { apiGet, apiPost } from "@/lib/api";

type WeeklyReportResponse = {
  report_markdown: string;
};

function toDateInput(date: Date) {
  return date.toISOString().slice(0, 10);
}

export default function ReportsPage() {
  const today = useMemo(() => new Date(), []);
  const weekStart = useMemo(() => {
    const date = new Date(today);
    date.setDate(date.getDate() - 6);
    return date;
  }, [today]);

  const { repos, selectedRepoId, setSelectedRepoId } = useRepos();
  const [repoId, setRepoId] = useState(selectedRepoId);
  const [startDate, setStartDate] = useState(toDateInput(weekStart));
  const [endDate, setEndDate] = useState(toDateInput(today));
  const [report, setReport] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (selectedRepoId && selectedRepoId !== repoId) setRepoId(selectedRepoId);
  }, [repoId, selectedRepoId]);

  async function generateReport() {
    if (!repoId) return;
    setLoading(true);
    setError("");
    try {
      const data = await apiPost<WeeklyReportResponse>("/api/reports/weekly", {
        repo_id: repoId,
        start_date: startDate,
        end_date: endDate
      });
      setReport(data.report_markdown);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "生成周报失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="TEAM COLLABORATION"
        title="研发报告"
        description="按时间范围统计 Issues、PRs、Merged PRs、Open PRs 与失败 CI，生成可直接发给团队负责人的 Markdown 周报。"
        actions={
          <Button variant="secondary" size="lg" onClick={() => void generateReport()} disabled={!repoId || loading}>
            <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> 重新生成
          </Button>
        }
      />

      <PageBody>
        <div className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <Panel className="self-start">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold text-foreground"><CalendarDays className="h-3.5 w-3.5 text-brand" /> 报告范围</h2>
            <div className="mt-3 grid gap-3">
              <Field label="仓库">
                <Select value={repoId} onChange={(event) => { setRepoId(event.target.value); setSelectedRepoId(event.target.value); }}>
                  {repos.length === 0 && <option value="">暂无仓库</option>}
                  {repos.map((repo) => <option key={repo.id} value={repo.id}>{repo.full_name}</option>)}
                </Select>
              </Field>
              <Field label="开始日期">
                <Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
              </Field>
              <Field label="结束日期">
                <Input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
              </Field>
              <Button variant="primary" onClick={() => void generateReport()} disabled={!repoId || loading}>
                {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <FileBarChart className="h-4 w-4" />}
                {loading ? "生成中…" : "生成周报"}
              </Button>
              <p className="text-2xs leading-4 text-faint">周报内容由后端基于仓库真实数据生成，未接入的指标不会伪造。</p>
            </div>
          </Panel>

          <div className="min-w-0 space-y-3">
            {error && <ErrorState message={error} onRetry={() => setError("")} />}
            <Panel>
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-foreground">Markdown 周报</h2>
                {report && <span className="text-2xs text-faint">{report.length} 字符</span>}
              </div>
              <div className="mt-3">
                {report ? (
                  <Markdown content={report} />
                ) : (
                  <EmptyState icon={FileBarChart} title="尚未生成周报" description="选择仓库和时间范围后生成。" className="min-h-64" />
                )}
              </div>
            </Panel>
          </div>
        </div>
      </PageBody>
    </>
  );
}

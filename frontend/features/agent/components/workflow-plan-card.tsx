import { CheckCircle2, ListTodo, RefreshCw } from "lucide-react";

import type { WorkflowPlan } from "../types";

export function WorkflowPlanCard({
  plan,
  status,
  disabled,
  onExecute
}: {
  plan: WorkflowPlan;
  status: "ready" | "executing" | "done" | "error";
  disabled: boolean;
  onExecute: () => void;
}) {
  const statusLabel = status === "executing" ? "执行中" : status === "done" ? "已执行" : status === "error" ? "执行失败" : "等待确认";
  return (
    <div className="rounded-md border border-brand-100 bg-brand-50/60 p-3 text-xs leading-5 text-foreground">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <ListTodo className="h-4 w-4 text-brand" />
            <span>计划模式</span>
            <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">{statusLabel}</span>
          </div>
          <div className="mt-1 line-clamp-2 text-muted">{plan.goal}</div>
        </div>
        <button
          type="button"
          onClick={onExecute}
          disabled={disabled || status === "executing" || status === "done"}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-brand px-3 text-xs font-medium text-white dark:text-[#0b0c10] transition hover:bg-brand disabled:cursor-not-allowed disabled:opacity-50"
        >
          {status === "executing" ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
          <span>{status === "done" ? "已执行" : status === "executing" ? "执行中" : "执行计划"}</span>
        </button>
      </div>
      <div className="mt-3 space-y-2">
        {plan.tasks.map((task, index) => (
          <div key={task.id} className="rounded-md border border-brand-100 bg-surface px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-foreground">
                {index + 1}. {task.agent_name}
              </span>
              <span className="shrink-0 rounded-md bg-sunken px-2 py-0.5 text-[11px] text-muted">{task.task_type}</span>
            </div>
            <div className="mt-1 text-muted">{task.objective}</div>
            <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-muted">
              {task.dependencies?.length ? <span>依赖：{task.dependencies.join(", ")}</span> : <span>无依赖</span>}
              <span>范围：{task.claim.target_type}</span>
              {task.critical && <span className="text-danger">关键任务</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

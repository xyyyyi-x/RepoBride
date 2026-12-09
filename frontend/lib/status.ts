import type { Tone } from "@/components/ui";

export function issueTone(state?: string | null): Tone {
  if (state === "open") return "success";
  if (state === "closed") return "violet";
  return "neutral";
}

export function prTone(state?: string | null, mergedAt?: string | null): Tone {
  if (mergedAt) return "violet";
  if (state === "open") return "success";
  if (state === "closed") return "danger";
  return "neutral";
}

export function ciTone(status?: string | null, conclusion?: string | null): Tone {
  const value = (conclusion || status || "").toLowerCase();
  if (["success", "completed"].includes(value)) return "success";
  if (["failure", "failed", "timed_out", "cancelled", "error"].includes(value)) return "danger";
  if (["in_progress", "queued", "running", "pending"].includes(value)) return "info";
  return "neutral";
}

export function issueCategoryLabel(key: string) {
  const labels: Record<string, string> = {
    unanswered: "待响应",
    discussing: "讨论中",
    decision: "待决策",
    accepted: "已处理",
    rejected: "已拒绝",
    closed: "已关闭"
  };
  return labels[key] ?? key;
}

export function priorityTone(priority?: string | null): Tone {
  if (priority === "P0") return "danger";
  if (priority === "P1") return "warning";
  if (priority === "P2") return "info";
  return "neutral";
}

export function conclusionTone(conclusion?: string | null): Tone {
  if (!conclusion) return "neutral";
  if (["进入开发", "建议合入", "已处理"].includes(conclusion)) return "success";
  if (["等待澄清", "修改后合入", "拆分"].includes(conclusion)) return "warning";
  if (["关闭", "拒绝", "暂缓"].includes(conclusion)) return "danger";
  return "brand";
}

export function riskLevelTone(level?: string | null): Tone {
  if (level === "high") return "danger";
  if (level === "medium") return "warning";
  return "neutral";
}

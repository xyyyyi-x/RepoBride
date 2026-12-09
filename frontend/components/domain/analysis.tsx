"use client";

import { AlertTriangle, CheckCircle2, ChevronDown, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Badge, EmptyState, Markdown, cn, type Tone } from "@/components/ui";
import type { AnalysisTraceItem } from "@/features/analysis/use-analysis-stream";

export function ConfidenceBadge({ value }: { value?: number | null }) {
  if (typeof value !== "number") return null;
  const tone: Tone = value >= 0.8 ? "success" : value >= 0.6 ? "warning" : "danger";
  return <Badge tone={tone}>{Math.round(value * 100)}% confidence</Badge>;
}

export function BulletSection({
  title,
  items,
  emptyLabel,
  tone = "default"
}: {
  title?: string;
  items: string[];
  emptyLabel: string;
  tone?: "default" | "warn" | "danger";
}) {
  const Icon = tone === "default" ? CheckCircle2 : AlertTriangle;
  return (
    <section className="rounded-md border border-border bg-surface p-3">
      {title && <h4 className="text-xs font-semibold text-foreground">{title}</h4>}
      {items.length === 0 ? (
        <p className={cn("text-xs leading-5 text-faint", title && "mt-1.5")}>{emptyLabel}</p>
      ) : (
        <ul className={cn("space-y-1.5 text-xs leading-5 text-muted", title && "mt-2")}>
          {items.map((item) => (
            <li key={item} className="flex gap-2">
              <Icon className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", tone === "danger" ? "text-danger" : tone === "warn" ? "text-warning" : "text-success")} />
              <span className="min-w-0">{item}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AnalysisTrace({
  items,
  running,
  className,
  defaultOpen = true
}: {
  items: AnalysisTraceItem[];
  running: boolean;
  className?: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const node = scrollRef.current;
    if (node) node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [items, open]);

  if (!items.length) return null;

  return (
    <div className={cn("overflow-hidden rounded-md border border-border bg-surface", className)}>
      <button type="button" onClick={() => setOpen((value) => !value)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left">
        <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-foreground">
          <ChevronDown className={cn("h-3 w-3 text-faint transition", !open && "-rotate-90")} />
          分析执行过程
          <span className="text-2xs font-normal text-faint">{items.length} 条事件</span>
        </span>
        <span className={cn("text-2xs font-medium", running ? "text-info" : "text-success")}>{running ? "运行中" : "已完成"}</span>
      </button>
      {open && (
        <div ref={scrollRef} className="max-h-64 space-y-1.5 overflow-y-auto scroll-thin border-t border-border bg-sunken/40 p-2">
          {items.map((item) => (
            <div
              key={item.id}
              className={cn(
                "rounded border px-2 py-1.5 text-2xs leading-5",
                item.kind === "error" ? "border-danger/25 bg-danger/5 text-danger" : item.kind === "thinking" ? "border-brand/20 bg-brand-50/50" : "border-border bg-surface"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-foreground">{item.title}</span>
                {item.status === "running" ? <LoaderCircle className="h-3 w-3 shrink-0 animate-spin text-info" /> : item.kind === "error" ? <AlertTriangle className="h-3 w-3 shrink-0" /> : <CheckCircle2 className="h-3 w-3 shrink-0 text-success" />}
              </div>
              {item.kind === "thinking" ? (
                <div className="mt-1 max-h-40 overflow-y-auto text-muted">
                  <Markdown content={item.content} className="text-2xs" />
                </div>
              ) : (
                <div className="mt-0.5 max-h-28 overflow-y-auto whitespace-pre-wrap text-muted">{item.content}</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AnalysisPlaceholder({ label }: { label: string }) {
  return <EmptyState icon={AlertTriangle} title="尚未生成分析" description={label} className="min-h-40" />;
}

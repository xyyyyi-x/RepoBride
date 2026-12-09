"use client";

import { ChevronDown, FileCode2 } from "lucide-react";
import { useState } from "react";

import { Badge, cn } from "@/components/ui";

type ParsedLine = {
  kind: "add" | "del" | "ctx" | "hunk" | "meta";
  text: string;
  oldNo: number | null;
  newNo: number | null;
};

export function parsePatch(patch?: string | null): ParsedLine[] {
  if (!patch) return [];
  const lines = patch.split("\n");
  const parsed: ParsedLine[] = [];
  let oldNo = 0;
  let newNo = 0;
  for (const line of lines) {
    if (line.startsWith("@@")) {
      const match = line.match(/@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if (match) {
        oldNo = Number(match[1]);
        newNo = Number(match[2]);
      }
      parsed.push({ kind: "hunk", text: line, oldNo: null, newNo: null });
      continue;
    }
    if (line.startsWith("+") && !line.startsWith("+++")) {
      parsed.push({ kind: "add", text: line.slice(1), oldNo: null, newNo });
      newNo += 1;
      continue;
    }
    if (line.startsWith("-") && !line.startsWith("---")) {
      parsed.push({ kind: "del", text: line.slice(1), oldNo, newNo: null });
      oldNo += 1;
      continue;
    }
    if (line.startsWith("\\")) {
      parsed.push({ kind: "meta", text: line, oldNo: null, newNo: null });
      continue;
    }
    parsed.push({ kind: "ctx", text: line.startsWith(" ") ? line.slice(1) : line, oldNo, newNo });
    oldNo += 1;
    newNo += 1;
  }
  return parsed;
}

export function DiffView({ patch }: { patch?: string | null }) {
  const lines = parsePatch(patch);
  if (!lines.length) {
    return <div className="rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-faint">该文件没有可展示的 diff 内容。</div>;
  }
  return (
    <div className="diff-scroll rounded-md border border-border bg-surface">
      {lines.map((line, index) => (
        <div key={index} className={cn("diff-row", line.kind)}>
          <span className="diff-ln">
            {line.oldNo ?? ""} {line.newNo ?? ""}
          </span>
          <span>{line.kind === "add" ? `+${line.text}` : line.kind === "del" ? `-${line.text}` : line.text || " "}</span>
        </div>
      ))}
    </div>
  );
}

export function FileDiffCard({
  filename,
  status,
  additions,
  deletions,
  patch,
  defaultOpen = false
}: {
  filename: string;
  status?: string;
  additions: number;
  deletions: number;
  patch?: string | null;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="overflow-hidden rounded-md border border-border bg-surface">
      <button type="button" onClick={() => setOpen((value) => !value)} className="flex w-full items-center gap-2 px-3 py-2 text-left transition hover:bg-sunken">
        <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 text-faint transition", !open && "-rotate-90")} />
        <FileCode2 className="h-3.5 w-3.5 shrink-0 text-muted" />
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">{filename}</span>
        {status && <Badge tone={status === "added" ? "success" : status === "removed" ? "danger" : "neutral"}>{status}</Badge>}
        <span className="shrink-0 text-2xs font-medium text-success">+{additions}</span>
        <span className="shrink-0 text-2xs font-medium text-danger">-{deletions}</span>
      </button>
      {open && (
        <div className="border-t border-border p-2">
          <DiffView patch={patch} />
        </div>
      )}
    </div>
  );
}

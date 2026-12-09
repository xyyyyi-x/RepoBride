"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { apiPostStream } from "@/lib/api";
import { getFriendlyError } from "@/lib/utils";

export type AnalysisTraceItem = {
  id: string;
  kind: "step" | "tool" | "thinking" | "result" | "error" | string;
  title: string;
  content: string;
  status?: "running" | "done" | "error" | string;
};

export function useAnalysisStream<T>() {
  const [result, setResult] = useState<T | null>(null);
  const [traceItems, setTraceItems] = useState<AnalysisTraceItem[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    []
  );

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setResult(null);
    setTraceItems([]);
    setError(null);
    setRunning(false);
  }, []);

  const run = useCallback(async (path: string, startLabel = "正在准备分析…") => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setResult(null);
    setError(null);
    setRunning(true);
    setTraceItems([{ id: `${Date.now()}-start`, kind: "step", title: "准备分析", content: startLabel, status: "running" }]);

    try {
      await apiPostStream(
        path,
        {},
        (event, data) => {
          if (event === "trace") {
            const payload = data as Omit<AnalysisTraceItem, "id">;
            setTraceItems((items) => [...items, { id: `${Date.now()}-${Math.random()}`, ...payload }]);
            return;
          }
          if (event === "thinking_delta") {
            const content = (data as { content?: string }).content ?? "";
            if (!content) return;
            setTraceItems((items) => {
              const last = items[items.length - 1];
              if (last?.kind === "thinking" && last.status === "running") {
                return [...items.slice(0, -1), { ...last, content: `${last.content}${content}` }];
              }
              return [
                ...items,
                { id: `${Date.now()}-${Math.random()}`, kind: "thinking", title: "公开分析过程", content, status: "running" }
              ];
            });
            return;
          }
          if (event === "final") {
            const payload = data as { result?: T };
            if (payload.result) setResult(payload.result);
            setTraceItems((items) => [
              ...items.map((item) => (item.kind === "thinking" ? { ...item, status: "done" } : item)),
              { id: `${Date.now()}-final`, kind: "result", title: "分析完成", content: "已生成结构化结论。", status: "done" }
            ]);
            return;
          }
          if (event === "error") {
            const message = (data as { message?: string }).message || "分析失败";
            setError(message);
            setTraceItems((items) => [...items, { id: `${Date.now()}-error`, kind: "error", title: "分析失败", content: message, status: "error" }]);
          }
        },
        { signal: controller.signal }
      );
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === "AbortError") {
        setTraceItems((items) => [...items.map((item) => (item.status === "running" ? { ...item, status: "done" } : item)), { id: `${Date.now()}-abort`, kind: "error", title: "已停止", content: "分析请求已取消。", status: "error" }]);
      } else {
        const message = getFriendlyError(reason);
        setError(message);
        setTraceItems((items) => [...items, { id: `${Date.now()}-error`, kind: "error", title: "请求失败", content: message, status: "error" }]);
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setRunning(false);
    }
  }, []);

  const abort = useCallback(() => abortRef.current?.abort(), []);

  return { result, traceItems, running, error, run, reset, abort };
}

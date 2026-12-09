"use client";

import { Check, FileSearch, Layers3, Search } from "lucide-react";

import { Badge, Field, Input, Select, cn } from "@/components/ui";
import type { KnowledgeConfig, ModelCatalog, RetrievalMethod } from "@/lib/rag";

type Props = {
  value: KnowledgeConfig;
  catalog: ModelCatalog | null;
  onChange: (value: KnowledgeConfig) => void;
  showChunking?: boolean;
};

const methods: { value: RetrievalMethod; label: string; note: string; icon: typeof Search }[] = [
  { value: "vector", label: "向量检索", note: "语义相近表达召回", icon: Layers3 },
  { value: "fulltext", label: "全文检索", note: "专有名词与精确关键词", icon: FileSearch },
  { value: "hybrid", label: "混合检索", note: "融合语义与关键词", icon: Search }
];

export function RetrievalSettings({ value, catalog, onChange, showChunking = true }: Props) {
  const update = <K extends keyof KnowledgeConfig>(key: K, next: KnowledgeConfig[K]) => onChange({ ...value, [key]: next });

  return (
    <div className="space-y-6">
      {showChunking && (
        <section>
          <h3 className="text-sm font-semibold text-foreground">分段设置</h3>
          <p className="mt-1 text-xs text-muted">按自然段落切分，过长段落会继续按长度拆开。修改只影响后续上传的文档。</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="最大分段长度" hint="200 – 4000">
              <Input type="number" min={200} max={4000} value={value.chunk_size} onChange={(event) => update("chunk_size", Number(event.target.value))} />
            </Field>
            <Field label="分段重叠长度" hint="0 – 1000">
              <Input type="number" min={0} max={1000} value={value.chunk_overlap} onChange={(event) => update("chunk_overlap", Number(event.target.value))} />
            </Field>
          </div>
        </section>
      )}

      <section>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">Embedding 模型</h3>
          {!catalog?.deepseek.embedding_available && <Badge tone="neutral">DeepSeek 无 Embedding</Badge>}
        </div>
        <p className="mt-1 text-xs text-muted">切换 Embedding 模型或 Provider 后，已有分段需要在保存时重建向量。</p>
        <Select
          className="mt-3"
          value={`${value.embedding_provider}::${value.embedding_model}`}
          onChange={(event) => {
            const [provider, model] = event.target.value.split("::");
            const selected = catalog?.embedding_models.find((item) => item.provider === provider && item.model === model);
            onChange({ ...value, embedding_provider: provider, embedding_model: model, embedding_dimensions: selected?.dimensions ?? value.embedding_dimensions });
          }}
        >
          {(catalog?.embedding_models ?? []).map((model) => (
            <option key={`${model.provider}-${model.model}`} value={`${model.provider}::${model.model}`}>
              {model.label}{model.available ? "" : " · 未配置，自动降级"}
            </option>
          ))}
          {!catalog && <option value={`${value.embedding_provider}::${value.embedding_model}`}>{value.embedding_model}</option>}
        </Select>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-foreground">检索方式</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {methods.map((method) => {
            const Icon = method.icon;
            const selected = value.retrieval_method === method.value;
            return (
              <button
                key={method.value}
                type="button"
                onClick={() => update("retrieval_method", method.value)}
                className={cn(
                  "relative rounded-md border p-3 text-left transition",
                  selected ? "border-brand/50 bg-brand-50" : "border-border bg-surface hover:bg-sunken"
                )}
              >
                {selected && <Check className="absolute right-2 top-2 h-3.5 w-3.5 text-brand" />}
                <Icon className={cn("h-4 w-4", selected ? "text-brand" : "text-muted")} />
                <span className="mt-2 block text-xs font-semibold text-foreground">{method.label}</span>
                <span className="mt-0.5 block text-2xs text-faint">{method.note}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="border-t border-border pt-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Rerank 模型</h3>
            <p className="mt-1 text-xs text-muted">对召回候选重新排序；API 不可用时使用本地启发式重排。</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={value.rerank_enabled}
            onClick={() => update("rerank_enabled", !value.rerank_enabled)}
            className={cn("relative h-5 w-9 shrink-0 rounded-full transition", value.rerank_enabled ? "bg-brand" : "bg-border-strong")}
            aria-label="启用 Rerank"
          >
            <span className={cn("absolute top-1 h-3.5 w-3.5 rounded-full bg-white transition", value.rerank_enabled ? "left-[20px]" : "left-1")} />
          </button>
        </div>
        {value.rerank_enabled && (
          <Select
            className="mt-3"
            value={`${value.rerank_provider}::${value.rerank_model}`}
            onChange={(event) => {
              const [provider, model] = event.target.value.split("::");
              onChange({ ...value, rerank_provider: provider, rerank_model: model });
            }}
          >
            {(catalog?.rerank_models ?? []).map((model) => (
              <option key={`${model.provider}-${model.model}`} value={`${model.provider}::${model.model}`}>
                {model.label}{model.available ? "" : " · 未配置，自动降级"}
              </option>
            ))}
            {!catalog && <option value={`${value.rerank_provider}::${value.rerank_model}`}>{value.rerank_model}</option>}
          </Select>
        )}
      </section>

      <section className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-foreground">Top K</span>
            <Input
              type="number"
              min={1}
              max={20}
              value={value.top_k}
              onChange={(event) => update("top_k", Number(event.target.value))}
              className="h-7 w-16 text-center"
            />
          </div>
          <input
            type="range"
            min={1}
            max={10}
            value={value.top_k}
            onChange={(event) => update("top_k", Number(event.target.value))}
            className="mt-2 w-full accent-[rgb(var(--brand))]"
          />
        </div>
        <div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-foreground">Score 阈值</span>
            <label className="flex items-center gap-1.5 text-2xs text-muted">
              <input
                type="checkbox"
                checked={value.score_threshold_enabled}
                onChange={(event) => update("score_threshold_enabled", event.target.checked)}
                className="h-3.5 w-3.5 accent-[rgb(var(--brand))]"
              />
              启用
            </label>
          </div>
          <div className="mt-2 flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              disabled={!value.score_threshold_enabled}
              value={value.score_threshold}
              onChange={(event) => update("score_threshold", Number(event.target.value))}
              className="min-w-0 flex-1 accent-[rgb(var(--brand))] disabled:opacity-40"
            />
            <span className="w-10 text-right font-mono text-xs text-muted">{value.score_threshold.toFixed(2)}</span>
          </div>
        </div>
      </section>
    </div>
  );
}

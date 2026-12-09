"use client";

import {
  BookOpen,
  Braces,
  Cable,
  CheckCircle2,
  LoaderCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Terminal
} from "lucide-react";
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
  StatTile,
  Tabs,
  cn
} from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { McpRuntime, SkillResponse } from "@/features/agent/types";

type View = "skills" | "mcp";

export default function SkillsPage() {
  const [skills, setSkills] = useState<SkillResponse[]>([]);
  const [runtime, setRuntime] = useState<McpRuntime | null>(null);
  const [selectedName, setSelectedName] = useState("");
  const [instructions, setInstructions] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("skills");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loadingInstructions, setLoadingInstructions] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [skillList, mcpRuntime] = await Promise.all([
        apiGet<{ skills: SkillResponse[] }>("/api/skills"),
        apiGet<McpRuntime>("/api/skills/mcp-status").catch(() => null)
      ]);
      setSkills(skillList.skills);
      setRuntime(mcpRuntime);
      setSelectedName((current) => (skillList.skills.some((item) => item.manifest.name === current) ? current : skillList.skills[0]?.manifest.name ?? ""));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "读取 Skill Registry 失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const selected = skills.find((item) => item.manifest.name === selectedName) ?? skills[0];
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return skills.filter((item) => !normalized || `${item.manifest.name} ${item.manifest.title} ${item.manifest.description} ${item.manifest.category}`.toLowerCase().includes(normalized));
  }, [query, skills]);

  useEffect(() => {
    if (!selected) {
      setInstructions(null);
      return;
    }
    let cancelled = false;
    setLoadingInstructions(true);
    apiGet<SkillResponse>(`/api/skills/${encodeURIComponent(selected.manifest.name)}`)
      .then((result) => {
        if (!cancelled) setInstructions(result.instructions ?? null);
      })
      .catch(() => {
        if (!cancelled) setInstructions(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingInstructions(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected]);

  return (
    <>
      <PageHeader
        eyebrow="AGENT ENGINEERING"
        title="Skills 与 MCP"
        description="查看按需加载的 Skill 指令契约、工具白名单，以及 stdio MCP Server 的真实握手与工具清单。"
        actions={
          <Button variant="secondary" size="lg" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> 重新验证
          </Button>
        }
      >
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <StatTile label="已注册 Skill" value={skills.length} icon={Braces} />
          <StatTile label="MCP 工具" value={runtime?.tools.length ?? "—"} icon={Cable} />
          <StatTile label="MCP 状态" value={runtime ? "握手成功" : error ? "验证失败" : "未验证"} icon={CheckCircle2} tone={runtime ? "success" : "warning"} />
          <StatTile label="协议" value={runtime?.protocol_version ?? "—"} icon={Terminal} />
        </div>
      </PageHeader>

      <PageBody>
        <div className="mx-auto max-w-6xl space-y-4">
          {error && <ErrorState message={error} onRetry={() => void load()} />}
          <Tabs
            items={[
              { value: "skills", label: "Skill Registry", count: skills.length, icon: Braces },
              { value: "mcp", label: "MCP Server", count: runtime?.tools.length, icon: Cable }
            ]}
            value={view}
            onChange={setView}
            className="border-b border-border pb-1"
          />

          {loading && skills.length === 0 && (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted"><LoaderCircle className="h-4 w-4 animate-spin text-brand" /> 正在读取能力注册表…</div>
          )}

          {view === "skills" && !loading && (
            <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
              <div className="space-y-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
                  <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索 Skill" className="pl-8" />
                </div>
                <div className="space-y-1.5">
                  {filtered.map((item) => {
                    const active = selected?.manifest.name === item.manifest.name;
                    return (
                      <button
                        key={item.manifest.name}
                        type="button"
                        onClick={() => setSelectedName(item.manifest.name)}
                        className={cn(
                          "w-full rounded-md border px-3 py-2.5 text-left transition",
                          active ? "border-brand/40 bg-brand-50" : "border-border bg-surface hover:bg-sunken"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={cn("text-xs font-semibold", active ? "text-brand" : "text-foreground")}>{item.manifest.title}</span>
                          <Badge tone="neutral" mono>v{item.manifest.version}</Badge>
                        </div>
                        <div className="mt-0.5 font-mono text-2xs text-faint">{item.manifest.name}</div>
                        <p className="mt-1 line-clamp-2 text-2xs leading-4 text-muted">{item.manifest.description}</p>
                      </button>
                    );
                  })}
                  {filtered.length === 0 && <EmptyState icon={Braces} title="没有匹配的 Skill" description="换个关键词试试。" className="min-h-32" />}
                </div>
              </div>

              {selected ? (
                <div className="space-y-3">
                  <Panel>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h2 className="text-md font-semibold text-foreground">{selected.manifest.title}</h2>
                          <Badge tone="neutral" mono>{selected.manifest.name}</Badge>
                          <Badge tone="brand">v{selected.manifest.version}</Badge>
                          <Badge tone="neutral">{selected.manifest.category}</Badge>
                        </div>
                        <p className="mt-1.5 max-w-2xl text-xs leading-5 text-muted">{selected.manifest.description}</p>
                      </div>
                      <Badge tone="success"><ShieldCheck className="h-3 w-3" /> {selected.manifest.safety_level}</Badge>
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <div className="rounded bg-sunken px-2.5 py-2">
                        <div className="text-2xs text-faint">Entrypoint</div>
                        <div className="mt-0.5 break-all font-mono text-xs text-foreground">{selected.manifest.entrypoint}</div>
                      </div>
                      <div className="rounded bg-sunken px-2.5 py-2">
                        <div className="text-2xs text-faint">Manifest 路径</div>
                        <div className="mt-0.5 break-all font-mono text-xs text-foreground">{selected.path}</div>
                      </div>
                    </div>
                  </Panel>

                  <div className="grid gap-3 lg:grid-cols-2">
                    <Panel>
                      <h3 className="text-xs font-semibold text-foreground">自动触发条件</h3>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {selected.manifest.triggers.map((trigger) => <Badge key={trigger} tone="brand">{trigger}</Badge>)}
                        {selected.manifest.triggers.length === 0 && <p className="text-xs text-faint">没有声明触发条件。</p>}
                      </div>
                      <h3 className="mt-4 text-xs font-semibold text-foreground">输入模式</h3>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {selected.manifest.input_modes.map((mode) => <Badge key={mode} tone="neutral">{mode}</Badge>)}
                      </div>
                    </Panel>
                    <Panel>
                      <h3 className="text-xs font-semibold text-foreground">绑定工具</h3>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {selected.manifest.tools.map((tool) => <Badge key={tool} tone="neutral" mono>{tool}</Badge>)}
                        {selected.manifest.tools.length === 0 && <p className="text-xs text-faint">没有绑定工具。</p>}
                      </div>
                      <h3 className="mt-4 text-xs font-semibold text-foreground">输出契约</h3>
                      <p className="mt-1.5 text-xs leading-5 text-muted">{selected.manifest.output_contract || "—"}</p>
                    </Panel>
                  </div>

                  <Panel>
                    <h3 className="text-xs font-semibold text-foreground">工作流步骤</h3>
                    <ol className="mt-2 space-y-1.5">
                      {selected.manifest.workflow_steps.map((step, index) => (
                        <li key={step} className="flex items-start gap-2 text-xs leading-5 text-muted">
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-sunken text-2xs font-semibold text-muted">{index + 1}</span>
                          <span className="break-all font-mono text-2xs">{step}</span>
                        </li>
                      ))}
                      {selected.manifest.workflow_steps.length === 0 && <p className="text-xs text-faint">没有声明工作流步骤。</p>}
                    </ol>
                  </Panel>

                  <Panel>
                    <div className="flex items-center justify-between">
                      <h3 className="flex items-center gap-1.5 text-xs font-semibold text-foreground"><BookOpen className="h-3.5 w-3.5 text-brand" /> SKILL.md 指令摘要</h3>
                      {loadingInstructions && <LoaderCircle className="h-3.5 w-3.5 animate-spin text-brand" />}
                    </div>
                    <pre className="log-view mt-2 max-h-80">{instructions?.trim() || "该 Skill 没有可展示的指令内容。"}</pre>
                  </Panel>
                </div>
              ) : (
                <EmptyState icon={Braces} title="选择一个 Skill" description="查看指令契约、工具白名单与工作流步骤。" />
              )}
            </div>
          )}

          {view === "mcp" && (
            <div className="space-y-3">
              {!runtime ? (
                <EmptyState icon={Cable} title="MCP Server 尚未验证" description={error ? "握手失败，请检查后端 MCP 子进程配置。" : "页面会真实执行 initialize、initialized 与 tools/list。"} />
              ) : (
                <>
                  <Panel>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-md font-semibold text-foreground">{runtime.server_name}</h2>
                        <p className="mt-0.5 text-2xs text-faint">Server v{runtime.server_version} · transport {runtime.transport}</p>
                      </div>
                      <Badge tone="success" dot>握手成功</Badge>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                      <div className="rounded bg-sunken px-2.5 py-2"><div className="text-2xs text-faint">Protocol</div><div className="mt-0.5 font-mono text-foreground">{runtime.protocol_version}</div></div>
                      <div className="rounded bg-sunken px-2.5 py-2"><div className="text-2xs text-faint">Transport</div><div className="mt-0.5 font-mono text-foreground">{runtime.transport}</div></div>
                      <div className="rounded bg-sunken px-2.5 py-2"><div className="text-2xs text-faint">工具数</div><div className="mt-0.5 font-mono text-foreground">{runtime.tools.length}</div></div>
                      <div className="rounded bg-sunken px-2.5 py-2"><div className="text-2xs text-faint">状态</div><div className="mt-0.5 font-mono text-success">{runtime.status}</div></div>
                    </div>
                  </Panel>

                  <Panel padded={false} className="overflow-hidden">
                    <div className="border-b border-border px-3 py-2">
                      <h3 className="text-xs font-semibold text-foreground">tools/list</h3>
                    </div>
                    <div className="divide-y divide-border">
                      {runtime.tools.map((tool) => (
                        <div key={tool.name} className="px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-semibold text-brand">{tool.name}</span>
                            <Badge tone="neutral">只读工具</Badge>
                          </div>
                          <p className="mt-1 text-xs leading-5 text-muted">{tool.description}</p>
                          <div className="mt-1 text-2xs text-faint">必填参数：{tool.input_schema.required?.join("、") || "无"}</div>
                        </div>
                      ))}
                      {runtime.tools.length === 0 && <div className="px-3 py-10 text-center text-xs text-faint">Server 没有暴露工具。</div>}
                    </div>
                  </Panel>
                </>
              )}
            </div>
          )}
        </div>
      </PageBody>
    </>
  );
}

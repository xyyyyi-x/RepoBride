import { Folder, X } from "lucide-react";

import type { AddProjectSource, AddProjectStatus } from "../types";
import { parseRepositoryInput } from "../utils";

export function AddProjectOverlay({
  source,
  repoUrl,
  localPath,
  cloneParentDir,
  provider,
  apiBaseUrl,
  token,
  loading,
  status,
  onSourceChange,
  onRepoUrlChange,
  onLocalPathChange,
  onCloneParentDirChange,
  onProviderChange,
  onApiBaseUrlChange,
  onTokenChange,
  onConnect,
  onClose
}: {
  source: AddProjectSource;
  repoUrl: string;
  localPath: string;
  cloneParentDir: string;
  provider: string;
  apiBaseUrl: string;
  token: string;
  loading: boolean;
  status: AddProjectStatus | null;
  onSourceChange: (value: AddProjectSource) => void;
  onRepoUrlChange: (value: string) => void;
  onLocalPathChange: (value: string) => void;
  onCloneParentDirChange: (value: string) => void;
  onProviderChange: (value: string) => void;
  onApiBaseUrlChange: (value: string) => void;
  onTokenChange: (value: string) => void;
  onConnect: () => void;
  onClose: () => void;
}) {
  const parsed = source === "remote" ? parseRepositoryInput(repoUrl) : null;
  const canConnect = source === "local" ? Boolean(localPath.trim()) : Boolean(repoUrl.trim());

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-sunken/35 p-6 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-project-title"
        className="flex max-h-[calc(100%-24px)] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-border bg-brand-50 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-brand-100 bg-brand-50 px-5 py-4">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Add Project</div>
            <h2 id="add-project-title" className="mt-1 text-xl font-semibold text-foreground">
              添加项目
            </h2>
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-muted transition hover:bg-brand-50 disabled:opacity-60"
            title="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]">
          <section className="rounded-md border border-border bg-surface p-4 shadow-sm">
            <div className="grid gap-4">
              <div className="grid grid-cols-2 overflow-hidden rounded-md border border-border bg-sunken p-1">
                <button
                  type="button"
                  onClick={() => onSourceChange("remote")}
                  className={`h-9 rounded px-3 text-sm font-medium transition ${
                    source === "remote" ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground"
                  }`}
                >
                  GitHub 地址
                </button>
                <button
                  type="button"
                  onClick={() => onSourceChange("local")}
                  className={`h-9 rounded px-3 text-sm font-medium transition ${
                    source === "local" ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground"
                  }`}
                >
                  本地仓库
                </button>
              </div>

              {source === "remote" ? (
                <div className="grid gap-4">
                  <label className="text-sm font-medium text-foreground">
                    GitHub 地址
                    <input
                      value={repoUrl}
                      onChange={(event) => onRepoUrlChange(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          onConnect();
                        }
                      }}
                      placeholder="https://github.com/owner/repository 或 owner/repository"
                      className="mt-2 h-11 w-full rounded-md border border-border bg-surface px-3 text-sm outline-none transition focus:border-brand/30 focus:ring-2 focus:text-brand"
                    />
                  </label>

                  <label className="text-sm font-medium text-foreground">
                    下载父目录
                    <input
                      value={cloneParentDir}
                      onChange={(event) => onCloneParentDirChange(event.target.value)}
                      placeholder="例如 D:\\code\\repos，留空则使用默认缓存目录"
                      className="mt-2 h-10 w-full rounded-md border border-border bg-surface px-3 text-sm outline-none transition focus:border-brand/30 focus:ring-2 focus:text-brand"
                    />
                  </label>
                </div>
              ) : (
                <label className="text-sm font-medium text-foreground">
                  本地仓库路径
                  <div className="mt-2 flex gap-2">
                    <input
                      value={localPath}
                      onChange={(event) => onLocalPathChange(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          onConnect();
                        }
                      }}
                      placeholder="例如 D:\\code\\my-repo"
                      className="h-11 min-w-0 flex-1 rounded-md border border-border bg-surface px-3 text-sm outline-none transition focus:border-brand/30 focus:ring-2 focus:text-brand"
                    />
                    <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-muted">
                      <Folder className="h-4 w-4" />
                    </span>
                  </div>
                </label>
              )}

              <div className="grid gap-3 md:grid-cols-2">
                <label className="text-sm font-medium text-foreground">
                  托管平台
                  <select
                    value={provider}
                    onChange={(event) => onProviderChange(event.target.value)}
                    className="mt-2 h-10 w-full rounded-md border border-border bg-surface px-3 text-sm outline-none transition focus:border-brand/30 focus:ring-2 focus:text-brand"
                  >
                    <option value="github">GitHub</option>
                    <option value="github_compatible">GitHub-compatible API</option>
                  </select>
                </label>

                <label className="text-sm font-medium text-foreground">
                  API Base URL
                  <input
                    value={apiBaseUrl}
                    disabled={provider === "github"}
                    onChange={(event) => onApiBaseUrlChange(event.target.value)}
                    className="mt-2 h-10 w-full rounded-md border border-border bg-surface px-3 text-sm outline-none transition focus:border-brand/30 focus:ring-2 focus:text-brand disabled:bg-sunken disabled:text-muted"
                  />
                </label>
              </div>

              <label className="text-sm font-medium text-foreground">
                Access Token
                <input
                  type="password"
                  value={token}
                  onChange={(event) => onTokenChange(event.target.value)}
                  placeholder="public repo 可留空，私有仓库需要 token"
                  className="mt-2 h-10 w-full rounded-md border border-border bg-surface px-3 text-sm outline-none transition focus:border-brand/30 focus:ring-2 focus:text-brand"
                />
              </label>

              {status && (
                <div
                  className={`rounded-md border px-3 py-2 text-sm leading-6 ${
                    status.type === "success" ? "border-success/25 bg-success/10 text-success" : "border-danger/25 bg-danger/10 text-danger"
                  }`}
                >
                  <div className="font-semibold">{status.title}</div>
                  {status.detail && <div className="mt-1 break-words">{status.detail}</div>}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={onConnect}
                  disabled={loading || !canConnect}
                  className="inline-flex h-10 items-center justify-center rounded-md bg-brand px-4 text-sm font-medium text-white dark:text-[#0b0c10] transition hover:bg-brand disabled:opacity-60"
                >
                  {loading ? "连接并同步中..." : "连接并同步"}
                </button>
                <button
                  onClick={onClose}
                  disabled={loading}
                  className="inline-flex h-10 items-center justify-center rounded-md border border-border bg-surface px-4 text-sm font-medium text-foreground transition hover:bg-sunken disabled:opacity-60"
                >
                  关闭
                </button>
              </div>
            </div>
          </section>

          <section className="rounded-md border border-border bg-surface p-4 shadow-sm">
            <h3 className="text-sm font-semibold text-foreground">识别结果</h3>
            <div className="mt-3 rounded-md bg-sunken p-3 text-sm leading-7 text-muted">
              {source === "remote" ? (
                <>
                  <div>
                    Owner: <span className="font-medium text-foreground">{parsed?.owner || "待识别"}</span>
                  </div>
                  <div>
                    Repository: <span className="font-medium text-foreground">{parsed?.repo || "待识别"}</span>
                  </div>
                  <div>
                    下载到: <span className="break-all font-medium text-foreground">{cloneParentDir.trim() || "默认缓存目录"}</span>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    本地路径: <span className="break-all font-medium text-foreground">{localPath.trim() || "待选择"}</span>
                  </div>
                  <div>
                    远程仓库: <span className="font-medium text-foreground">提交后从 origin 识别</span>
                  </div>
                </>
              )}
            </div>
            <div className="mt-4 space-y-2 text-xs leading-6 text-muted">
              {source === "remote" ? (
                <div>支持 `https://github.com/owner/repo`、`git@github.com:owner/repo.git`、`owner/repo`。</div>
              ) : (
                <div>本地仓库需要已配置 `origin` 远程地址。</div>
              )}
              <div>连接成功后会同步 GitHub 数据，并在后台索引代码用于代码 RAG 和风险分析。</div>
              <div>如果连接失败，会直接显示后端返回的原因，不再展开原始 JSON。</div>
            </div>
          </section>
          </div>
        </div>
      </div>
    </div>
  );
}

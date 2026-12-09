"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  CircleDot,
  FolderGit2,
  GitBranch,
  Menu,
  Plus,
  Search,
  Settings2,
  X
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Logo } from "@/components/brand/logo";
import { useRepos } from "@/components/providers/repo-provider";
import { ThemeToggle } from "@/components/theme/theme-provider";
import { Badge, IconButton, StatusDot } from "@/components/ui";
import { API_BASE_URL } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { navigation, routeInfo } from "@/lib/navigation";
import { formatRelativeTime } from "@/lib/utils";

function RepoSwitcher({ compact = false }: { compact?: boolean }) {
  const { repos, selectedRepo, setSelectedRepoId } = useRepos();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-2 text-left transition hover:bg-sunken"
        title="切换当前仓库"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-brand-50 text-brand">
          <FolderGit2 className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium text-foreground">
            {selectedRepo?.name || selectedRepo?.full_name || (repos.length ? "选择仓库" : "尚未连接仓库")}
          </span>
          <span className="block truncate text-2xs text-faint">
            {selectedRepo ? `${selectedRepo.owner} / ${selectedRepo.default_branch || "main"}` : "连接 GitHub 或本地仓库"}
          </span>
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-faint" />
      </button>

      {open && (
        <>
          <button className="fixed inset-0 z-30 cursor-default" aria-label="关闭仓库选择" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-[calc(100%+6px)] z-40 w-full min-w-[260px] overflow-hidden rounded-lg border border-border bg-surface shadow-pop">
            {repos.length === 0 ? (
              <div className="px-3 py-4 text-xs leading-5 text-muted">
                还没有连接仓库。
                <Link href="/repos" className="mt-1 block font-medium text-brand" onClick={() => setOpen(false)}>
                  去连接仓库
                </Link>
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto scroll-thin p-1">
                {repos.map((repo) => (
                  <button
                    key={repo.id}
                    type="button"
                    onClick={() => {
                      setSelectedRepoId(repo.id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-start gap-2 rounded-md px-2 py-2 text-left transition ${
                      selectedRepo?.id === repo.id ? "bg-brand-50" : "hover:bg-sunken"
                    }`}
                  >
                    <GitBranch className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-foreground">{repo.full_name}</span>
                      <span className="mt-0.5 block truncate text-2xs text-faint">
                        {repo.provider || "github"} · 同步于 {repo.last_sync_at ? formatRelativeTime(repo.last_sync_at) : "尚未同步"}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
            <div className="border-t border-border p-1">
              <Link
                href="/repos"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-md px-2 py-2 text-xs font-medium text-muted transition hover:bg-sunken hover:text-foreground"
              >
                <Settings2 className="h-3.5 w-3.5" /> 管理仓库
              </Link>
            </div>
          </div>
        </>
      )}
      {compact && null}
    </div>
  );
}

function NavContent({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="min-h-0 flex-1 overflow-y-auto scroll-thin px-2 py-2">
      {navigation.map((group) => (
        <div key={group.label} className="mb-4">
          {!collapsed && <div className="eyebrow px-2 pb-1.5 pt-1">{group.label}</div>}
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  className={`group relative flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition ${
                    active
                      ? "bg-brand-50 font-medium text-brand"
                      : "text-muted hover:bg-sunken hover:text-foreground"
                  } ${collapsed ? "justify-center" : ""}`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                  {active && !collapsed && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand" />}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function NewSessionButton({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        onNavigate?.();
        if (pathname === "/") {
          window.dispatchEvent(new CustomEvent("repobride:new-session"));
        } else {
          router.push("/?new=1");
        }
      }}
      className={`flex w-full items-center gap-2 rounded-md bg-brand px-2.5 py-2 text-xs font-semibold text-white transition hover:bg-brand-700 dark:text-[#0b0c10] ${
        collapsed ? "justify-center" : ""
      }`}
      title="新建 Agent 会话"
    >
      <Plus className="h-3.5 w-3.5" />
      {!collapsed && <span>新建 Agent 会话</span>}
    </button>
  );
}

function Sidebar({ collapsed, onCollapse, onNavigate }: { collapsed: boolean; onCollapse: () => void; onNavigate?: () => void }) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <div className={`flex h-14 shrink-0 items-center border-b border-border ${collapsed ? "justify-center px-2" : "justify-between px-3"}`}>
        <Link href="/" onClick={onNavigate} className="min-w-0 flex-1">
          <Logo collapsed={collapsed} subtitle={collapsed ? undefined : "AI ENGINEERING"} />
        </Link>
        {!collapsed && <IconButton label="收起侧边栏" icon={ChevronsLeft} onClick={onCollapse} size="sm" />}
      </div>
      {collapsed ? (
        <div className="flex flex-col items-center gap-2 border-b border-border px-2 py-3">
          <IconButton label="展开侧边栏" icon={ChevronsRight} onClick={onCollapse} />
        </div>
      ) : (
        <div className="grid gap-2 border-b border-border px-3 py-3">
          <RepoSwitcher />
          <NewSessionButton collapsed={false} onNavigate={onNavigate} />
        </div>
      )}
      <NavContent collapsed={collapsed} onNavigate={onNavigate} />
      <div className={`shrink-0 border-t border-border ${collapsed ? "flex justify-center p-2" : "p-3"}`}>
        <SidebarFooter collapsed={collapsed} />
      </div>
    </div>
  );
}

function SidebarFooter({ collapsed }: { collapsed: boolean }) {
  const [online, setOnline] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE_URL}/health`)
      .then((response) => setOnline(response.ok))
      .catch(() => setOnline(false));
    return () => {
      cancelled = true;
    };
  }, []);
  if (collapsed) return <ThemeToggle compact />;
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2 text-2xs text-faint">
        <StatusDot tone={online === null ? "neutral" : online ? "success" : "danger"} pulse={online === null} />
        <span className="truncate">{online === null ? "检测服务…" : online ? "API 在线" : "API 离线"}</span>
        <span className="text-border-strong">·</span>
        <span>v{BRAND.version}</span>
      </div>
      <ThemeToggle compact />
    </div>
  );
}

function Topbar({ onOpenMobile }: { onOpenMobile: () => void }) {
  const pathname = usePathname();
  const info = useMemo(() => routeInfo(pathname), [pathname]);
  const { selectedRepo } = useRepos();

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-3 lg:px-5">
      <div className="flex min-w-0 items-center gap-2">
        <IconButton label="打开导航" icon={Menu} onClick={onOpenMobile} className="lg:hidden" />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-2xs text-faint">
            <span>{info.group}</span>
            <span>/</span>
            <span className="text-muted">{info.title}</span>
          </div>
          <div className="truncate text-sm font-semibold text-foreground">{info.title}</div>
        </div>
      </div>

      <div className="flex min-w-0 items-center gap-2">
        <Link
          href="/repos"
          className="hidden min-w-0 items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5 transition hover:bg-sunken sm:flex"
          title="当前仓库"
        >
          <FolderGit2 className="h-3.5 w-3.5 shrink-0 text-muted" />
          <span className="max-w-[220px] truncate text-xs font-medium text-foreground">{selectedRepo?.full_name || "未选择仓库"}</span>
          {selectedRepo && <Badge tone="neutral" mono>{selectedRepo.default_branch || "main"}</Badge>}
        </Link>
        <Link
          href="/issues"
          className="hidden h-8 w-8 items-center justify-center rounded-md text-muted transition hover:bg-sunken hover:text-foreground lg:inline-flex"
          title="快速搜索研发对象"
          aria-label="快速搜索研发对象"
        >
          <Search className="h-4 w-4" />
        </Link>
        <ThemeToggle />
        <div className="hidden h-5 w-px bg-border sm:block" />
        <ButtonLikeIdentity />
      </div>
    </header>
  );
}

function ButtonLikeIdentity() {
  const { repos } = useRepos();
  return (
    <div className="hidden items-center gap-2 sm:flex" title="当前工作区">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sunken text-2xs font-semibold text-muted">
        {repos.length}
      </span>
      <span className="text-2xs text-faint">repos</span>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem("repobride.sidebar.collapsed");
    if (stored === "1") setCollapsed(true);
  }, []);

  function toggleCollapse() {
    setCollapsed((value) => {
      const next = !value;
      window.localStorage.setItem("repobride.sidebar.collapsed", next ? "1" : "0");
      return next;
    });
  }

  return (
    <div className="flex h-screen min-h-0 overflow-hidden bg-canvas text-foreground">
      <aside
        className="hidden shrink-0 border-r border-border transition-[width] duration-200 lg:block"
        style={{ width: collapsed ? 60 : 236 }}
      >
        <Sidebar collapsed={collapsed} onCollapse={toggleCollapse} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div className="absolute inset-0 bg-black/45" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px] border-r border-border bg-surface shadow-pop">
            <div className="absolute right-2 top-2 z-10">
              <IconButton label="关闭导航" icon={X} onClick={() => setMobileOpen(false)} />
            </div>
            <Sidebar collapsed={false} onCollapse={() => undefined} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Topbar onOpenMobile={() => setMobileOpen(true)} />
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</main>
      </div>
    </div>
  );
}

"use client";

import { clsx } from "clsx";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  LoaderCircle,
  X,
  type LucideIcon
} from "lucide-react";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

export function cn(...values: Array<string | false | null | undefined>) {
  return clsx(values);
}

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "subtle";
type ButtonSize = "sm" | "md" | "lg";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-brand text-white shadow-sm hover:bg-brand-700 disabled:bg-brand/50 dark:text-[#0b0c10]",
  secondary:
    "border border-border bg-surface text-foreground hover:bg-sunken disabled:text-faint",
  ghost: "text-muted hover:bg-sunken hover:text-foreground disabled:text-faint",
  danger:
    "border border-danger/30 bg-danger/5 text-danger hover:bg-danger/10 disabled:opacity-50",
  subtle:
    "bg-brand-50 text-brand hover:bg-brand-100 disabled:opacity-50"
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-7 gap-1.5 rounded-md px-2.5 text-xs",
  md: "h-8.5 gap-2 rounded-md px-3 text-sm",
  lg: "h-10 gap-2 rounded-md px-4 text-md"
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button
      className={cn(
        "inline-flex shrink-0 items-center justify-center whitespace-nowrap font-medium transition-colors disabled:cursor-not-allowed",
        buttonVariants[variant],
        buttonSizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function IconButton({
  label,
  icon: Icon,
  className,
  size = "md",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  icon: LucideIcon;
  size?: "sm" | "md";
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md text-muted transition hover:bg-sunken hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40",
        size === "sm" ? "h-7 w-7" : "h-8 w-8",
        className
      )}
      {...props}
    >
      <Icon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Badges and status                                                   */
/* ------------------------------------------------------------------ */

export type Tone = "neutral" | "brand" | "success" | "warning" | "danger" | "info" | "violet";

const toneClasses: Record<Tone, string> = {
  neutral: "border-border bg-sunken text-muted",
  brand: "border-brand/20 bg-brand-50 text-brand",
  success: "border-success/25 bg-success/10 text-success",
  warning: "border-warning/25 bg-warning/10 text-warning",
  danger: "border-danger/25 bg-danger/10 text-danger",
  info: "border-info/25 bg-info/10 text-info",
  violet: "border-violet-400/25 bg-violet-500/10 text-violet-500 dark:text-violet-300"
};

export function Badge({
  children,
  tone = "neutral",
  className,
  mono = false,
  dot = false
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
  mono?: boolean;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-2xs font-medium leading-4",
        toneClasses[tone],
        mono && "font-mono",
        className
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />}
      {children}
    </span>
  );
}

export function StatusDot({ tone = "neutral", pulse = false }: { tone?: Tone; pulse?: boolean }) {
  const colors: Record<Tone, string> = {
    neutral: "bg-faint",
    brand: "bg-brand",
    success: "bg-success",
    warning: "bg-warning",
    danger: "bg-danger",
    info: "bg-info",
    violet: "bg-violet-500"
  };
  return (
    <span className={cn("inline-block h-1.5 w-1.5 shrink-0 rounded-full", colors[tone], pulse && "animate-pulse")} />
  );
}

export function runTone(status?: string | null): Tone {
  const normalized = (status ?? "").toLowerCase();
  if (["success", "completed", "completed_with_failures", "passed", "ready", "done"].includes(normalized)) return "success";
  if (["failure", "failed", "error", "cancelled", "timed_out"].includes(normalized)) return "danger";
  if (["running", "in_progress", "queued", "building", "pending"].includes(normalized)) return "info";
  if (["degraded", "stale", "partial", "not_evaluated", "incomplete"].includes(normalized)) return "warning";
  return "neutral";
}

/* ------------------------------------------------------------------ */
/* Page structure                                                      */
/* ------------------------------------------------------------------ */

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  children
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="border-b border-border bg-surface px-5 py-4 lg:px-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <div className="eyebrow">{eyebrow}</div>}
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground">{title}</h1>
          {description && <p className="mt-1 max-w-3xl text-sm leading-5 text-muted">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  );
}

export function PageBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("min-h-0 flex-1 overflow-auto scroll-thin px-5 py-5 lg:px-7", className)}>{children}</div>;
}

export function Panel({
  children,
  className,
  padded = true
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section className={cn("rounded-lg border border-border bg-surface", padded && "p-4", className)}>
      {children}
    </section>
  );
}

export function SectionHeader({
  title,
  description,
  icon: Icon,
  actions,
  className
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-md font-semibold text-foreground">
          {Icon && <Icon className="h-4 w-4 text-brand" />}
          {title}
        </h2>
        {description && <p className="mt-1 text-xs leading-5 text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral"
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
  tone?: Tone;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface px-3.5 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted">{label}</span>
        {Icon && <Icon className="h-3.5 w-3.5 text-faint" />}
      </div>
      <div className={cn("mt-1.5 text-xl font-semibold tabular-nums text-foreground", tone === "danger" && "text-danger", tone === "success" && "text-success", tone === "warning" && "text-warning", tone === "brand" && "text-brand")}>
        {value}
      </div>
      {hint && <div className="mt-0.5 text-2xs text-faint">{hint}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* States                                                              */
/* ------------------------------------------------------------------ */

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-h-48 flex-col items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface px-6 py-10 text-center", className)}>
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sunken text-muted">
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="mt-3 text-sm font-semibold text-foreground">{title}</h3>
      {description && <p className="mt-1 max-w-md text-xs leading-5 text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = "正在加载...", className }: { label?: string; className?: string }) {
  return (
    <div className={cn("flex items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 py-12 text-sm text-muted", className)}>
      <LoaderCircle className="h-4 w-4 animate-spin text-brand" />
      {label}
    </div>
  );
}

export function ErrorState({ message, onRetry, className }: { message: string; onRetry?: () => void; className?: string }) {
  return (
    <div className={cn("flex items-start gap-3 rounded-lg border border-danger/25 bg-danger/5 px-4 py-3 text-sm text-danger", className)}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1 leading-5">{message}</div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="shrink-0 text-xs font-semibold underline underline-offset-2">
          重试
        </button>
      )}
    </div>
  );
}

export function InlineNotice({ children, tone = "success" }: { children: ReactNode; tone?: Tone }) {
  const Icon = tone === "danger" || tone === "warning" ? AlertTriangle : CheckCircle2;
  return (
    <div className={cn("flex items-start gap-2 rounded-md border px-3 py-2 text-xs leading-5", toneClasses[tone])}>
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span className="min-w-0">{children}</span>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded bg-sunken", className)} />;
}

/* ------------------------------------------------------------------ */
/* Forms                                                               */
/* ------------------------------------------------------------------ */

const fieldClass =
  "w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground outline-none transition placeholder:text-faint focus:border-brand/60 focus:ring-2 focus:ring-brand/10 disabled:cursor-not-allowed disabled:bg-sunken disabled:text-faint";

export function Label({ children, hint, htmlFor }: { children: ReactNode; hint?: string; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="flex items-baseline justify-between gap-3 text-xs font-medium text-foreground">
      <span>{children}</span>
      {hint && <span className="text-2xs font-normal text-faint">{hint}</span>}
    </label>
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label hint={hint}>{label}</Label>
      {children}
    </div>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldClass, "h-8.5", className)} {...props} />;
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldClass, "min-h-20 resize-y py-2 leading-5", className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(fieldClass, "h-8.5 cursor-pointer pr-8", className)} {...props}>
      {children}
    </select>
  );
}

export function Checkbox({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground transition hover:bg-sunken">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-3.5 w-3.5 accent-[rgb(var(--brand))]"
      />
      <span className="min-w-0 truncate">{label}</span>
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Tabs                                                                */
/* ------------------------------------------------------------------ */

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
  size = "md"
}: {
  items: Array<{ value: T; label: string; count?: number; icon?: LucideIcon }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <div className={cn("flex min-w-0 items-center gap-0.5 overflow-x-auto scroll-thin", className)} role="tablist">
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-md font-medium transition",
              size === "sm" ? "h-7 px-2 text-xs" : "h-8 px-2.5 text-sm",
              active ? "bg-brand-50 text-brand" : "text-muted hover:bg-sunken hover:text-foreground"
            )}
          >
            {Icon && <Icon className="h-3.5 w-3.5" />}
            {item.label}
            {typeof item.count === "number" && (
              <span className={cn("rounded px-1 text-2xs tabular-nums", active ? "bg-brand/10" : "bg-sunken text-faint")}>{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Segmented<T extends string>({
  items,
  value,
  onChange,
  className
}: {
  items: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("inline-flex rounded-md border border-border bg-sunken p-0.5", className)}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          onClick={() => onChange(item.value)}
          className={cn(
            "h-7 rounded px-3 text-xs font-medium transition",
            value === item.value ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground"
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Overlays                                                            */
/* ------------------------------------------------------------------ */

function useOverlay(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") closeRef.current();
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = "max-w-3xl",
  className
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
  className?: string;
}) {
  useOverlay(open, onClose);
  const titleId = useId();
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/45 p-4 backdrop-blur-[2px] sm:p-8">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn("my-auto flex max-h-[calc(100vh-4rem)] w-full flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-pop", width, className)}
      >
        <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-3.5">
          <div className="min-w-0">
            <h2 id={titleId} className="text-md font-semibold text-foreground">{title}</h2>
            {description && <p className="mt-1 text-xs leading-5 text-muted">{description}</p>}
          </div>
          <IconButton label="关闭" icon={X} onClick={onClose} />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto scroll-thin px-5 py-4">{children}</div>
        {footer && <footer className="flex items-center justify-end gap-2 border-t border-border bg-sunken/50 px-5 py-3">{footer}</footer>}
      </div>
    </div>,
    document.body
  );
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = "max-w-2xl"
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  useOverlay(open, onClose);
  const titleId = useId();
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex justify-end bg-black/45 backdrop-blur-[2px]" onMouseDown={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn("flex h-full w-full flex-col border-l border-border bg-surface shadow-pop", width)}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-md font-semibold text-foreground">{title}</h2>
            {description && <p className="mt-1 text-xs leading-5 text-muted">{description}</p>}
          </div>
          <IconButton label="关闭" icon={X} onClick={onClose} />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto scroll-thin px-5 py-4">{children}</div>
        {footer && <footer className="flex items-center justify-end gap-2 border-t border-border bg-sunken/50 px-5 py-3">{footer}</footer>}
      </aside>
    </div>,
    document.body
  );
}

/* ------------------------------------------------------------------ */
/* Content helpers                                                     */
/* ------------------------------------------------------------------ */

export function CodeBlock({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);
  return (
    <div className="group relative">
      <pre ref={ref}>{children}</pre>
      <button
        type="button"
        onClick={() => {
          const text = ref.current?.innerText ?? "";
          void navigator.clipboard.writeText(text).then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1400);
          });
        }}
        className="absolute right-2 top-2 inline-flex h-6 items-center gap-1 rounded border border-border bg-surface px-1.5 text-2xs text-muted opacity-0 transition group-hover:opacity-100"
        title="复制代码"
      >
        {copied ? <CheckCircle2 className="h-3 w-3 text-success" /> : null}
        {copied ? "已复制" : "复制"}
      </button>
    </div>
  );
}

export function Markdown({ content, className }: { content: string; className?: string }) {
  return (
    <div className={cn("markdown-body", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          table: ({ children, ...props }) => (
            <div className="markdown-table-wrap">
              <table {...props}>{children}</table>
            </div>
          ),
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          a: ({ children, ...props }) => (
            <a {...props} target="_blank" rel="noreferrer">
              {children}
            </a>
          )
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export function ScoreBar({ value, tone }: { value?: number | null; tone?: Tone }) {
  const pct = typeof value === "number" ? Math.max(0, Math.min(1, value)) * 100 : 0;
  const resolved = tone ?? (pct >= 90 ? "success" : pct >= 75 ? "warning" : "danger");
  const colors: Record<Tone, string> = {
    neutral: "bg-faint",
    brand: "bg-brand",
    success: "bg-success",
    warning: "bg-warning",
    danger: "bg-danger",
    info: "bg-info",
    violet: "bg-violet-500"
  };
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-sunken">
      <div className={cn("h-full rounded-full transition-all", colors[resolved])} style={{ width: `${Math.max(2, pct)}%` }} />
    </div>
  );
}

export function MetaRow({ items }: { items: Array<{ label: string; value: ReactNode }> }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-faint">{item.label}</dt>
          <dd className="mt-0.5 truncate font-medium text-foreground">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function InlineLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline">
      {children}
      <ArrowRight className="h-3 w-3" />
    </button>
  );
}

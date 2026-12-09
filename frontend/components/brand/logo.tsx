import { clsx } from "clsx";

type LogoProps = {
  size?: number;
  className?: string;
  title?: string;
};

/**
 * RepoBride mark: three repository nodes joined by a bridge, with a git-branch
 * fork resolving into a single shared line. Original artwork for this project.
 */
export function LogoMark({ size = 28, className, title = "RepoBride" }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={clsx("shrink-0", className)}
      role="img"
      aria-label={title}
    >
      <rect width="32" height="32" rx="9" fill="currentColor" />
      <path d="M8 11.5h4.4M8 20.5h4.4M8 16h3" stroke="white" strokeWidth="1.8" strokeLinecap="round" opacity="0.72" />
      <circle cx="6.6" cy="11.5" r="1.9" fill="white" />
      <circle cx="6.6" cy="20.5" r="1.9" fill="white" opacity="0.72" />
      <path d="M12.4 11.5c4.6 0 4.2 9 8.8 9M12.4 20.5c4.6 0 4.2-9 8.8-9" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="23.4" cy="16" r="3.1" fill="white" />
      <circle cx="23.4" cy="16" r="1.25" fill="currentColor" />
    </svg>
  );
}

export function Logo({
  size = 28,
  className,
  collapsed = false,
  subtitle,
}: LogoProps & { collapsed?: boolean; subtitle?: string }) {
  return (
    <span className={clsx("flex min-w-0 items-center gap-2.5", className)}>
      <LogoMark size={size} />
      {!collapsed && (
        <span className="min-w-0 flex-1 leading-none">
          <span className="block truncate text-[15px] font-semibold tracking-tight text-foreground">
            Repo<span className="text-brand">Bride</span>
          </span>
          {subtitle && <span className="mt-1 block truncate text-[9px] font-medium uppercase tracking-[0.12em] text-muted">{subtitle}</span>}
        </span>
      )}
    </span>
  );
}

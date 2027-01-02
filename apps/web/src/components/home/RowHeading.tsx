import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

interface RowHeadingProps {
  title: string;
  leading?: ReactNode;
  subtitle?: string;
  to?: string;
  count?: number;
  featured?: boolean;
  linkLabel?: string;
}

/** Un seul arrêt de tabulation pour le titre et son action. */
export function RowHeading({
  title,
  leading,
  subtitle,
  to,
  count,
  featured,
  linkLabel = "Tout voir",
}: RowHeadingProps) {
  const heading = (
    <>
      {leading && (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {leading}
        </span>
      )}
      <div className="min-w-0">
        <h2 className="h-display-lg wrap-anywhere text-text">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-text-muted tabular-nums">{subtitle}</p>}
      </div>
      {count ? <span className="text-sm text-text-dim tabular-nums">{count}</span> : null}
      {featured && (
        <span className="shrink-0 rounded bg-accent-muted px-2 py-1 font-semibold text-accent text-xs">
          À la une
        </span>
      )}
    </>
  );
  return (
    <header className="page-shell mb-1">
      {to ? (
        <Link to={to} className="group/title flex min-h-11 items-center gap-3">
          {heading}
          <span className="ml-auto inline-flex shrink-0 items-center gap-2 font-medium text-sm text-text-muted transition-colors group-hover/title:text-accent">
            <span className="max-sm:sr-only">{linkLabel}</span>
            <ArrowRight size={18} aria-hidden />
          </span>
        </Link>
      ) : (
        <div className="flex min-h-11 items-center gap-3">{heading}</div>
      )}
    </header>
  );
}

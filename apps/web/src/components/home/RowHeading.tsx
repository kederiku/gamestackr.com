import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

interface RowHeadingProps {
  title: string;
  to?: string;
  count?: number;
  featured?: boolean;
  linkLabel?: string;
}

/** Un seul arrêt de tabulation pour le titre et son action. */
export function RowHeading({
  title,
  to,
  count,
  featured,
  linkLabel = "Tout voir",
}: RowHeadingProps) {
  const heading = (
    <>
      <h2 className="h-display-lg min-w-0 text-text">{title}</h2>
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
            <span className="hidden sm:inline">{linkLabel}</span>
            <ArrowRight size={18} aria-hidden />
          </span>
        </Link>
      ) : (
        <div className="flex min-h-11 items-center gap-3">{heading}</div>
      )}
    </header>
  );
}

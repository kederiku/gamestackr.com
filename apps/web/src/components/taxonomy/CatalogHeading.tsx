import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface CatalogHeadingProps {
  title: string;
  icon?: LucideIcon;
  metadata?: ReactNode;
  description?: string | null;
  children?: ReactNode;
}

/** En-tête des index et des catégories, aligné avec la première ligne de résultats. */
export function CatalogHeading({
  title,
  icon: Icon,
  metadata,
  description,
  children,
}: CatalogHeadingProps) {
  return (
    <header className="page-shell flex flex-wrap items-center justify-between gap-5 pt-3 pb-6 sm:pt-5 sm:pb-8">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <h1 className="h-display-xl flex min-w-0 items-center gap-2 wrap-anywhere sm:gap-3">
            {Icon && <Icon aria-hidden className="size-7 shrink-0 text-accent sm:size-9" />}
            {title}
          </h1>
          {metadata ? <p className="text-meta wrap-anywhere">{metadata}</p> : null}
        </div>
        {description?.trim() ? (
          <p className="mt-3 max-w-prose wrap-anywhere text-text-muted leading-relaxed">
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </header>
  );
}

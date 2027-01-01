import type { ReactNode } from "react";

interface CatalogHeadingProps {
  title: string;
  metadata?: ReactNode;
  description?: string | null;
  children?: ReactNode;
}

/** En-tête des index et des catégories, aligné avec la première ligne de résultats. */
export function CatalogHeading({ title, metadata, description, children }: CatalogHeadingProps) {
  return (
    <header className="page-shell flex flex-wrap items-center justify-between gap-5 pt-3 pb-6 sm:pt-5 sm:pb-8">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <h1 className="h-display-xl">{title}</h1>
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

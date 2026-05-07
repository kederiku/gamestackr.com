import { ChevronRight } from "lucide-react";
import { Fragment } from "react";
import { Link } from "react-router";

export interface BreadcrumbItem {
  /** Label affiché. Pour la page courante, c'est le titre. */
  name: string;
  /** Path relatif (ex: `/browse`). Si omis pour le dernier item, c'est rendu
   * comme texte plain (pas de lien sur soi-même). */
  path?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

/**
 * Fil d'Ariane visible (HTML), à coupler avec `<StructuredData>` JSON-LD pour
 * que Google le voit en double — les Rich Results SERP s'affichent quand les
 * deux signaux sont présents. Aussi un signal de maillage interne fort
 * (chaque crumb = un `<a>` indexable).
 *
 * Le dernier item est rendu avec `aria-current="page"` et sans `<Link>`.
 */
export function Breadcrumbs({ items, className = "" }: BreadcrumbsProps) {
  if (items.length === 0) return null;
  return (
    <nav
      aria-label="Fil d'Ariane"
      className={`mx-auto max-w-7xl px-4 pt-4 sm:px-6 lg:px-8 ${className}`}
    >
      <ol className="flex flex-wrap items-center gap-1 text-text-muted text-xs">
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          return (
            <Fragment key={`${item.name}-${i}`}>
              <li>
                {isLast || !item.path ? (
                  <span aria-current={isLast ? "page" : undefined} className="text-text">
                    {item.name}
                  </span>
                ) : (
                  <Link to={item.path} className="transition-colors hover:text-text">
                    {item.name}
                  </Link>
                )}
              </li>
              {!isLast ? (
                <li aria-hidden="true">
                  <ChevronRight size={12} className="text-text-dim" strokeWidth={2} />
                </li>
              ) : null}
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

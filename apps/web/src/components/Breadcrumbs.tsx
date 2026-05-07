import { ChevronRight, House } from "lucide-react";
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
 *
 * UX :
 * - Le 1er crumb pointant sur "/" reçoit une icône Maison (compact + iconique).
 * - Hover : underline avec offset (Apple/Linear-like).
 * - Truncation par item (max-w-[200px]) : un nom de franchise long ne casse
 *   pas le layout responsive.
 */
export function Breadcrumbs({ items, className = "" }: BreadcrumbsProps) {
  if (items.length === 0) return null;
  return (
    <nav
      aria-label="Fil d'Ariane"
      className={`mx-auto max-w-7xl px-4 pt-5 pb-1 sm:px-6 lg:px-8 ${className}`}
    >
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-text-muted text-xs sm:text-sm">
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          const isHomeLink = i === 0 && item.path === "/";
          return (
            <Fragment key={`${item.name}-${i}`}>
              <li className="flex min-w-0 items-center">
                {isLast || !item.path ? (
                  <span
                    aria-current={isLast ? "page" : undefined}
                    className="block max-w-[220px] truncate font-medium text-text"
                  >
                    {item.name}
                  </span>
                ) : (
                  <Link
                    to={item.path}
                    className="flex max-w-[220px] items-center gap-1.5 truncate rounded-md px-1 py-0.5 text-text-muted decoration-text-dim/40 underline-offset-4 transition-colors hover:bg-bg-elevated/40 hover:text-text hover:underline"
                  >
                    {isHomeLink ? (
                      <House
                        size={14}
                        strokeWidth={2}
                        aria-hidden="true"
                        className="shrink-0"
                      />
                    ) : null}
                    <span className="truncate">{item.name}</span>
                  </Link>
                )}
              </li>
              {!isLast ? (
                <li aria-hidden="true" className="flex shrink-0 items-center text-text-dim/50">
                  <ChevronRight size={14} strokeWidth={1.5} />
                </li>
              ) : null}
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

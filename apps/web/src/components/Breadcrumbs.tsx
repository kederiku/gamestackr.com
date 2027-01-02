import { ChevronRight, House } from "lucide-react";
import { Fragment } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";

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
 * Fil d'Ariane visible — à coupler avec `BreadcrumbList` JSON-LD côté caller.
 *
 * WHY : Rich Results SERP s'affichent quand les deux signaux (HTML + JSON-LD)
 *   sont présents. Aussi maillage interne fort (chaque crumb = un `<a>`
 *   indexable). Le dernier item porte `aria-current="page"` (pas de `<Link>`).
 */
export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  if (items.length === 0) return null;
  return (
    <nav
      aria-label="Fil d'Ariane"
      className={cn("mx-auto max-w-[1680px] py-1.5 sm:py-3", className)}
    >
      <ol className="flex max-w-full items-center gap-x-1.5 text-sm text-text-muted">
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          const isHomeLink = i === 0 && item.path === "/";
          return (
            <Fragment key={`${item.name}-${item.path ?? "no-path"}`}>
              <li
                className={cn(
                  "flex min-w-0 items-center",
                  isHomeLink && "max-sm:-mx-3 max-sm:shrink-0",
                  isLast && items.length > 2 && "max-sm:sr-only",
                )}
              >
                {isLast || !item.path ? (
                  <span
                    aria-current={isLast ? "page" : undefined}
                    className="block max-w-[34rem] truncate px-1 py-0.5 font-medium text-text"
                  >
                    {item.name}
                  </span>
                ) : (
                  <Link
                    to={item.path}
                    className={cn(
                      "flex min-h-11 min-w-0 max-w-[220px] sm:min-h-9 items-center gap-1.5 rounded text-text-muted transition-colors hover:text-accent",
                      isHomeLink && "max-sm:min-w-11 max-sm:justify-center",
                    )}
                  >
                    {isHomeLink ? (
                      <House
                        size={14}
                        strokeWidth={2}
                        aria-hidden="true"
                        className="shrink-0 max-sm:size-4"
                      />
                    ) : null}
                    <span className={cn("truncate", isHomeLink && "max-sm:sr-only")}>
                      {item.name}
                    </span>
                  </Link>
                )}
              </li>
              {!isLast ? (
                <li
                  aria-hidden="true"
                  className={cn(
                    "flex shrink-0 items-center px-0.5 text-text-dim/70",
                    items.length > 2 && i === items.length - 2 && "max-sm:hidden",
                  )}
                >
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

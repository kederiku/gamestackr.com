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
 * STRUCTURE :
 *   - Conteneur pill frosted glass (bg-elevated/50 + ring + backdrop-blur)
 *     qui délimite visuellement le breadcrumb du hero en dessous
 *   - Icône Maison sur le 1er crumb si path = "/"
 *   - Chevron séparateur entre items (`aria-hidden`)
 *   - Truncation par item (max-w-[220px]) pour les longs noms de franchise
 * DEPS : `react-router` Link uniquement.
 */
export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  if (items.length === 0) return null;
  return (
    <nav
      aria-label="Fil d'Ariane"
      // Container : même largeur que toutes les pages du site (home, browse,
      // game detail, studios, franchises, etc.) — `max-w-[1680px]` standard
      // du DS. Pas de horizontal padding ici : le pill `<ol>` ci-dessous est
      // `inline-flex` donc son bord gauche s'aligne sur celui du container
      // parent, évite le décalage de ~32px (lg:px-8) qu'on avait avant.
      className={cn("mx-auto max-w-[1680px] pt-5 pb-4", className)}
    >
      <ol className="inline-flex max-w-full flex-wrap items-center gap-x-1 gap-y-0.5 rounded-full bg-bg-elevated/50 px-3.5 py-1.5 font-mono text-[11px] text-text-muted tracking-[0.02em] shadow-sm ring-1 ring-bg-divider/40 backdrop-blur-md sm:text-[12px]">
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          const isHomeLink = i === 0 && item.path === "/";
          return (
            <Fragment key={`${item.name}-${i}`}>
              <li className="flex min-w-0 items-center">
                {isLast || !item.path ? (
                  <span
                    aria-current={isLast ? "page" : undefined}
                    className="block max-w-[220px] truncate px-1 py-0.5 font-medium text-text"
                  >
                    {item.name}
                  </span>
                ) : (
                  <Link
                    to={item.path}
                    className="flex max-w-[220px] items-center gap-1.5 truncate rounded-full px-2 py-0.5 text-text-muted decoration-text-dim/40 underline-offset-4 transition-colors hover:bg-bg-chip hover:text-text"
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
                <li
                  aria-hidden="true"
                  className="flex shrink-0 items-center px-0.5 text-text-dim/50"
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

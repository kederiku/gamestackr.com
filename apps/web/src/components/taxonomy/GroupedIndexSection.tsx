/**
 * Section de groupe des pages d'index groupées (/platforms par constructeur,
 * /age-ratings par organisme) — header baseline + grille de link cards.
 *
 * WHY : squelette identique entre les anciennes `ManufacturerSection` et
 *   `OrganizationSection` (audit B4) — seuls le groupage amont (qui reste
 *   dans chaque page) et la leaf card diffèrent. Le titre devient un lien
 *   quand `titleHref` est fourni (cross-link SEO, ex. constructeur →
 *   `/studios/<slug>`).
 * STRUCTURE :
 *   - `<section aria-labelledby>` ; l'id du heading existe dans LES DEUX
 *     branches (Link ou h2) — `aria-labelledby` le référence
 *     inconditionnellement, sans id sur le lien l'aria serait cassé
 *   - header baseline : titre (Link ou h2) + compteur
 *   - `<ul>` grid responsive 1-4 cols (children = `<li>` du caller)
 * DEPS : `Link` react-router.
 */

import { pluralize } from "@gamestackr/utils";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";
import { ICON_SIZE } from "@/lib/icons";

interface GroupedIndexSectionProps {
  /** Id HTML du heading — référencé par l'`aria-labelledby` de la section. */
  headingId: string;
  title: string;
  /** Si fourni, le titre est rendu en lien (maillage SEO). */
  titleHref?: string | null;
  count: number;
  countLabel: string;
  countPlural?: string;
  compact?: boolean;
  /** Items de la grille — des `<li>` (le caller garde la main sur les keys). */
  children: ReactNode;
}

export function GroupedIndexSection({
  headingId,
  title,
  titleHref,
  count,
  countLabel,
  countPlural,
  compact,
  children,
}: GroupedIndexSectionProps) {
  return (
    <section aria-labelledby={headingId}>
      <header className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <h2 id={headingId} className="h-display-lg">
          {titleHref ? (
            <Link
              to={titleHref}
              className="inline-flex min-h-11 items-center gap-2 wrap-anywhere hover:text-accent"
            >
              {title}
              <ArrowUpRight
                className="shrink-0 text-accent"
                size={ICON_SIZE.lg}
                aria-hidden="true"
              />
            </Link>
          ) : (
            title
          )}
        </h2>
        <span className="h-px flex-1 bg-bg-divider" aria-hidden="true" />
        <span className="text-meta">
          {count} {pluralize(count, countLabel, countPlural)}
        </span>
      </header>
      <ul
        className={cn(
          "grid grid-cols-2 gap-2 sm:gap-3",
          compact
            ? "sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6"
            : "md:grid-cols-3 lg:grid-cols-4",
        )}
      >
        {children}
      </ul>
    </section>
  );
}

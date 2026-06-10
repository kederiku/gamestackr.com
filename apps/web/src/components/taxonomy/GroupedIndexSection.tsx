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
import type { ReactNode } from "react";
import { Link } from "react-router";

interface GroupedIndexSectionProps {
  /** Id HTML du heading — référencé par l'`aria-labelledby` de la section. */
  headingId: string;
  title: string;
  /** Si fourni, le titre est rendu en lien (maillage SEO). */
  titleHref?: string | null;
  count: number;
  /** Libellé singulier du compteur ("plateforme", "rating") — pluriel en "s". */
  countLabel: string;
  /** Items de la grille — des `<li>` (le caller garde la main sur les keys). */
  children: ReactNode;
}

export function GroupedIndexSection({
  headingId,
  title,
  titleHref,
  count,
  countLabel,
  children,
}: GroupedIndexSectionProps) {
  return (
    <section aria-labelledby={headingId}>
      <header className="mb-4 flex items-baseline gap-2">
        {titleHref ? (
          <Link
            id={headingId}
            to={titleHref}
            className="font-bold text-2xl text-text decoration-text-dim/40 underline-offset-4 hover:underline"
          >
            {title}
          </Link>
        ) : (
          <h2 id={headingId} className="font-bold text-2xl text-text">
            {title}
          </h2>
        )}
        <span className="text-text-dim text-xs">
          {count} {pluralize(count, countLabel)}
        </span>
      </header>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {children}
      </ul>
    </section>
  );
}

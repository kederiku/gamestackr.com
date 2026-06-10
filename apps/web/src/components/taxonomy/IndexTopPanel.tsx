/**
 * Panel "premium" de la section Top des pages d'index riches (/studios,
 * /franchises) — border subtle + bg légèrement élevé + halo accent en haut.
 *
 * WHY : isole visuellement la section "shelf" curated du reste de la liste
 *   exhaustive. Était dupliqué au caractère près entre `StudiosIndexPage` et
 *   `FranchisesIndexPage` (seuls l'eyebrow et les cards diffèrent) — extrait
 *   ici (audit B3), sans générifier les leaf cards (choix d'équipe : elles
 *   restent spécifiques à chaque page).
 * STRUCTURE :
 *   - `<section>` container max-w + wrapper panel + halo accent top
 *   - header : eyebrow Trophy + h2 "Les plus prolifiques" + sous-titre Top N
 *   - grille responsive 2-6 cols (children = top cards spécifiques)
 * DEPS : `Trophy` lucide.
 */

import { Trophy } from "lucide-react";
import type { ReactNode } from "react";

interface IndexTopPanelProps {
  /** Texte de l'eyebrow ("Top studios", "Top franchises"). */
  eyebrow: string;
  /** Taille effective du top affiché ("Top N par jeux référencés"). */
  topCount: number;
  /** Cards du top (leaves spécifiques à chaque page). */
  children: ReactNode;
}

export function IndexTopPanel({ eyebrow, topCount, children }: IndexTopPanelProps) {
  return (
    <section className="mx-auto mt-6 max-w-[1680px] px-4 sm:px-6 lg:px-8">
      {/* Wrapper "panel premium" : border subtle + bg légèrement élevé +
       *  halo accent en haut → isole visuellement la section "shelf"
       *  curated du reste de la liste exhaustive. */}
      <div className="relative overflow-hidden rounded-card border border-white/[0.05] bg-white/[0.015] p-5 sm:p-7">
        {/* Halo accent top — signature "shelf featured" subtle. */}
        <span
          aria-hidden="true"
          className="-translate-x-1/2 pointer-events-none absolute top-0 left-1/2 h-[2px] w-[60%] bg-gradient-to-r from-transparent via-accent-to/40 to-transparent"
        />

        <header className="mb-5 flex items-end justify-between gap-4">
          <div>
            <span className="mb-1.5 inline-flex items-center gap-1.5 font-medium font-mono text-[11px] text-accent-to uppercase tracking-[0.14em]">
              <Trophy size={12} strokeWidth={2.25} aria-hidden="true" />
              {eyebrow}
            </span>
            <h2 className="font-display font-semibold text-text text-[22px] -tracking-[0.02em] sm:text-[26px]">
              Les plus prolifiques
            </h2>
            <p className="mt-1 font-mono text-[12px] text-text-dim tracking-[0.02em]">
              Top {topCount} par jeux référencés
            </p>
          </div>
        </header>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6">
          {children}
        </div>
      </div>
    </section>
  );
}

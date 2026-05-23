import type { components } from "@gamestackr/api-types";

type CompanyDetail = components["schemas"]["CompanyDetail"];

interface StudioStatBannerProps {
  company: CompanyDetail;
}

/**
 * Stats inline sous le hero studio — `[21 JEUX] [21 DÉVELOPPÉS] [21 ÉDITÉS] [3 EVENTS]`.
 *
 * WHY : signal de richesse immédiat à l'arrivée sur la fiche studio. Sans
 *   ces stats, l'utilisateur doit scroller pour saisir l'ampleur du studio
 *   (FromSoftware ~30 jeux, Nintendo 200+, indé ~5). Pas de wrapper card —
 *   stats étalées sur toute la largeur du hero, juste séparées du bloc
 *   supérieur par une ligne fine `border-t`. Pattern Letterboxd / Wikipedia
 *   factbox. `<dl>` sémantique (term/definition) pour l'a11y — le SR
 *   annonce "jeux : 47, développés : 30, édités : 12, events : 8".
 *   Graceful empty : si TOUTES les stats sont à 0 (cas extrême — studio
 *   référencé mais aucun jeu encore seedé), la section ne se rend pas.
 * STRUCTURE :
 *   - Wrapper `<dl>` avec `border-t` séparateur + padding-top
 *   - Array `stats[]` filtré sur count > 0 (les zéros sont silencieux)
 *   - Chaque stat = chiffre big display tabular-nums + label mono dim
 *     en uppercase tracking-wide, alignés sur 4 colonnes max
 *   - Counts venant des annotations backend `CompanyDetail.games_count`,
 *     `developed_count`, `published_count`, et longueur de `events[]`
 * DEPS : props `company` (CompanyDetail).
 */
export function StudioStatBanner({ company }: StudioStatBannerProps) {
  const eventsCount = company.events?.length ?? 0;
  const stats = [
    { label: "Jeux", count: company.games_count },
    { label: "Développés", count: company.developed_count },
    { label: "Édités", count: company.published_count },
    { label: "Events", count: eventsCount },
  ].filter((s) => s.count > 0);

  if (stats.length === 0) return null;

  return (
    <dl className="flex flex-wrap items-start gap-x-10 gap-y-6 border-white/[0.06] border-t pt-8 sm:gap-x-12">
      {stats.map((s) => (
        <div key={s.label} className="flex flex-col gap-1">
          <dt className="sr-only">{s.label}</dt>
          <dd className="font-display font-semibold text-[28px] text-text leading-none -tracking-[0.02em] tabular-nums sm:text-[32px]">
            {s.count}
          </dd>
          <dd
            className="font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]"
            aria-hidden="true"
          >
            {s.label}
          </dd>
        </div>
      ))}
    </dl>
  );
}

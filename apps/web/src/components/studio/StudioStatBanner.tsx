import type { components } from "@gamestackr/api-types";

type CompanyDetail = components["schemas"]["CompanyDetail"];

interface StudioStatBannerProps {
  company: CompanyDetail;
}

/**
 * Banner compact de stats studio sous le hero — `N jeux · M développés · …`.
 *
 * WHY : signal de richesse immédiat à l'arrivée sur la fiche studio. Sans
 *   ce banner, l'utilisateur doit scroller pour saisir l'ampleur du studio
 *   (FromSoftware ~30 jeux, Nintendo 200+, indé ~5). Compact (1 ligne)
 *   pour ne pas dominer le hero. `<dl>` sémantique (term/definition) pour
 *   l'a11y — le SR annonce "jeux : 47, développés : 30, édités : 12, events : 8".
 *   `tabular-nums` pour l'alignement vertical des chiffres si la layout
 *   wrap sur petit écran. Graceful empty : si TOUTES les stats sont à 0
 *   (cas extrême — studio référencé mais aucun jeu encore seedé), la
 *   section ne se rend pas (return null).
 * STRUCTURE :
 *   - Array `stats[]` filtré sur count > 0 (les zéros sont silencieux)
 *   - Rendu en `<dl>` flex wrap avec séparateurs `·` aria-hidden
 *   - Chaque stat = `<dt class="sr-only">label</dt><dd>{count} {label}</dd>`
 *     (le `<dt>` est pour les SR, l'utilisateur voyant le voit comme inline)
 *   - Counts venant des annotations backend `CompanyDetail.games_count`,
 *     `developed_count`, `published_count`, et longueur de `events[]`
 * DEPS : props `company` (CompanyDetail).
 */
export function StudioStatBanner({ company }: StudioStatBannerProps) {
  const eventsCount = company.events?.length ?? 0;
  const stats = [
    { label: "jeux", count: company.games_count },
    { label: "développés", count: company.developed_count },
    { label: "édités", count: company.published_count },
    { label: "events", count: eventsCount },
  ].filter((s) => s.count > 0);

  if (stats.length === 0) return null;

  return (
    <dl className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm text-text-muted">
      {stats.map((s, i) => (
        <span key={s.label} className="flex items-baseline gap-1.5">
          {i > 0 ? (
            <span className="text-text-dim/60" aria-hidden="true">
              ·
            </span>
          ) : null}
          <dt className="sr-only">{s.label}</dt>
          <dd className="font-medium text-text tabular-nums">{s.count}</dd>
          <dd className="text-text-muted" aria-hidden="true">
            {s.label}
          </dd>
        </span>
      ))}
    </dl>
  );
}

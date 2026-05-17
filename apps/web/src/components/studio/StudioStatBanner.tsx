import type { components } from "@gamestackr/api-types";

type CompanyDetail = components["schemas"]["CompanyDetail"];

interface StudioStatBannerProps {
  company: CompanyDetail;
}

/** Banner compact de stats sous le hero : N jeux · M développés ·
 *  K édités · X events historiques. Donne un signal de richesse
 *  immédiat à l'arrivée sur la fiche. <dl> sémantique pour l'a11y
 *  (terme/définition), tabular-nums pour l'alignement. Rendu uniquement
 *  si au moins une stat est > 0 (sinon section silencieuse).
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

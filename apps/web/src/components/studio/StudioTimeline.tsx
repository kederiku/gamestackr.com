import type { components } from "@gamestackr/api-types";
import { Link } from "react-router";

type CompanyEvent = components["schemas"]["CompanyEvent"];

interface StudioTimelineProps {
  events: readonly CompanyEvent[];
}

/** Labels FR pour le champ event.kind. Aligné sur l'enum backend. */
const KIND_LABELS: Record<string, string> = {
  FOUNDED: "Fondation",
  CLOSED: "Fermeture",
  ACQUIRED: "Acquisition",
  MERGED: "Fusion",
  RENAMED: "Renommage",
  LOGO_CHANGED: "Changement de logo",
  RESTRUCTURED: "Restructuration",
  IPO: "Introduction en bourse",
  OTHER: "Événement",
};

/** Seuil au-dessus duquel la frise verticale devient scrollable interne
 *  (max-h + overflow-y-auto) pour ne pas saturer la page. 20 events
 *  couvre 99% des cas — au-delà (FromSoftware avec ~30+ events seedés)
 *  on contient pour préserver la lecture. */
const TIMELINE_SCROLL_THRESHOLD = 20;

export function StudioTimeline({ events }: StudioTimelineProps) {
  if (events.length === 0) return null;

  const isLong = events.length > TIMELINE_SCROLL_THRESHOLD;

  return (
    <section aria-labelledby="histoire">
      <header className="mb-6">
        <h2 id="histoire" tabIndex={-1} className="h-display-lg">
          Histoire <span className="text-meta ml-1.5 font-sans font-normal">({events.length})</span>
        </h2>
      </header>

      <section
        tabIndex={isLong ? 0 : undefined}
        aria-label={isLong ? "Événements du studio" : undefined}
        className={isLong ? "relative max-h-[600px] overflow-y-auto pr-2" : undefined}
      >
        <ol className="relative max-w-3xl space-y-6 pl-8 before:absolute before:top-2 before:bottom-2 before:left-2 before:w-px before:bg-bg-divider">
          {events.map((event) => (
            <li key={event.id} className="relative">
              {/* Bullet point */}
              <span
                aria-hidden="true"
                className="absolute top-1.5 -left-7 size-2.5 rounded-full bg-accent"
              />

              <div className="flex gap-3">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="flex flex-wrap items-baseline gap-x-2.5">
                    <span className="font-semibold text-text tabular-nums">{event.year}</span>
                    <span className="font-medium text-accent text-sm">
                      {KIND_LABELS[event.kind] ?? event.kind}
                    </span>
                  </p>
                  <h3 className="font-semibold text-base text-text leading-snug">{event.title}</h3>
                  {event.description ? (
                    <p className="text-sm text-text-muted leading-relaxed">{event.description}</p>
                  ) : null}
                  {event.related_company ? (
                    <p className="text-sm">
                      <span className="text-text-dim">→ </span>
                      <Link
                        to={`/studios/${event.related_company.slug}`}
                        className="font-medium text-text underline decoration-text-faint hover:text-accent"
                      >
                        {event.related_company.name}
                      </Link>
                    </p>
                  ) : null}
                </div>
                {/* Thumbnail logo pour les events LOGO_CHANGED qui ont une
                 *  FK logo_history associée (cf. CompanyEvent.logo_history).
                 *  Si pas d'image, on ne rend rien. */}
                {event.logo_history?.image_url ? (
                  <img
                    src={event.logo_history.image_url}
                    onError={(event) => {
                      event.currentTarget.hidden = true;
                    }}
                    alt={`Logo ${event.year}`}
                    width={48}
                    height={48}
                    loading="lazy"
                    className="size-12 shrink-0 rounded-button bg-text object-contain p-1"
                  />
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </section>
  );
}

import type { components } from "@gamestackr/api-types";
import { ArrowRight } from "lucide-react";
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
      <header className="mb-5">
        <h2 id="histoire" tabIndex={-1} className="h-display-lg">
          Histoire <span className="text-meta ml-1.5 font-sans font-normal">({events.length})</span>
        </h2>
      </header>

      <section
        tabIndex={isLong ? 0 : undefined}
        aria-label={isLong ? "Événements du studio" : undefined}
        className={isLong ? "relative max-h-[600px] overflow-y-auto pr-2" : undefined}
      >
        <ol className="max-w-3xl">
          {events.map((event) => {
            const label = KIND_LABELS[event.kind] ?? event.kind;
            return (
              <li
                key={event.id}
                className="group/event flex items-start gap-4 pb-6 last:pb-0 sm:gap-6"
              >
                <span className="h-display shrink-0 text-2xl text-accent tabular-nums sm:text-3xl">
                  {event.year}
                </span>
                <div className="relative flex min-w-0 flex-1 self-stretch gap-3 pl-5 before:absolute before:top-3 before:-bottom-9 before:left-1 before:w-px before:bg-bg-divider group-last/event:before:hidden">
                  <span
                    aria-hidden
                    className="absolute top-2 left-0 size-2 rounded-full bg-accent"
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <h3 className="font-semibold text-base text-text leading-snug">
                      {event.title}
                    </h3>
                    {event.kind !== "OTHER" && !event.title.startsWith(label) && (
                      <p className="text-meta">{label}</p>
                    )}
                    {event.description ? (
                      <p className="text-sm text-text-muted leading-relaxed">{event.description}</p>
                    ) : null}
                    {event.related_company ? (
                      <p className="text-sm">
                        <Link
                          to={`/studios/${event.related_company.slug}`}
                          className="inline-flex min-h-11 items-center gap-1.5 font-medium text-text underline decoration-text-faint hover:text-accent"
                        >
                          {event.related_company.name} <ArrowRight size={16} aria-hidden />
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
            );
          })}
        </ol>
      </section>
    </section>
  );
}

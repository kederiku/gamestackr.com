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

/**
 * Frise chronologique verticale de l'histoire d'un studio — style Wikipedia.
 *
 * WHY : feature éditoriale qui contextualise un studio (FromSoftware,
 *   Nintendo, etc.). Sémantique `<ol>` car l'ordre chronologique signifie
 *   quelque chose. Graceful empty : zéro event = section ne se rend pas.
 *   Scroll interne avec fade-bottom au-delà de TIMELINE_SCROLL_THRESHOLD
 *   pour préserver la lecture (Nintendo seedé avec 30+ events).
 * STRUCTURE :
 *   - Header h2 "Histoire (N)"
 *   - `<ol>` avec ligne verticale gradient (`before:` pseudo-element)
 *   - Chaque event : bullet point + année + kind label FR + titre +
 *     description + related_company link + thumbnail logo (LOGO_CHANGED)
 *   - Mapping `KIND_LABELS` pour traduire l'enum backend
 * DEPS : props `events` (CompanyEvent[]) uniquement.
 */
export function StudioTimeline({ events }: StudioTimelineProps) {
  if (events.length === 0) return null;

  const isLong = events.length > TIMELINE_SCROLL_THRESHOLD;

  return (
    <section aria-labelledby="studio-timeline-heading">
      <header className="mb-6">
        <h2
          id="studio-timeline-heading"
          className="font-display font-semibold text-text text-[22px] -tracking-[0.02em] sm:text-[24px]"
        >
          Histoire{" "}
          <span className="ml-1.5 font-mono font-normal text-[13px] text-text-dim tabular-nums tracking-normal">
            ({events.length})
          </span>
        </h2>
      </header>

      <div
        className={
          isLong
            ? "relative max-h-[600px] overflow-y-auto pr-2 [mask-image:linear-gradient(to_bottom,black_calc(100%-48px),transparent)]"
            : undefined
        }
      >
        <ol className="relative space-y-5 pl-8 before:absolute before:top-2 before:bottom-2 before:left-[10px] before:w-px before:bg-gradient-to-b before:from-accent-from/30 before:via-accent-to/30 before:to-transparent">
          {events.map((event) => (
            <li key={event.id} className="relative">
              {/* Bullet point */}
              <span
                aria-hidden="true"
                className="absolute top-1.5 -left-7 size-[10px] rounded-full bg-gradient-to-br from-accent-from to-accent-to ring-2 ring-bg-elevated"
              />

              <div className="flex gap-3">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="flex flex-wrap items-baseline gap-x-2.5">
                    <span className="font-display font-semibold text-[15px] text-text tabular-nums -tracking-[0.01em]">
                      {event.year}
                    </span>
                    <span className="font-medium font-mono text-[10px] text-accent-to uppercase tracking-[0.1em]">
                      {KIND_LABELS[event.kind] ?? event.kind}
                    </span>
                  </p>
                  <h3 className="font-semibold text-[15px] text-text leading-snug">
                    {event.title}
                  </h3>
                  {event.description ? (
                    <p className="text-sm text-text-muted leading-relaxed">{event.description}</p>
                  ) : null}
                  {event.related_company ? (
                    <p className="text-sm">
                      <span className="text-text-dim">→ </span>
                      <Link
                        to={`/studios/${event.related_company.slug}`}
                        className="font-medium text-text underline decoration-transparent underline-offset-4 transition-colors hover:decoration-accent-to/60"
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
                    alt={`Logo ${event.year}`}
                    width={48}
                    height={48}
                    loading="lazy"
                    className="size-12 shrink-0 rounded-md bg-bg-elevated object-contain p-1 ring-1 ring-bg-divider/40"
                  />
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

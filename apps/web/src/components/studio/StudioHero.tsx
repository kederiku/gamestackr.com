import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { CalendarDays, ExternalLink, Gamepad2, History, MapPin } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { PlaceholderImage } from "@/components/PlaceholderImage";
import { TaxonomyMark } from "@/components/taxonomy/TaxonomyMark";
import { ReportTrigger } from "@/feedback/ReportTrigger";
import { cn } from "@/lib/cn";
import { ICON_SIZE } from "@/lib/icons";
import { StudioStatusBadge } from "./StudioStatusBadge";

type CompanyDetail = components["schemas"]["CompanyDetail"];

interface StudioHeroProps {
  company: CompanyDetail;
}

export function StudioHero({ company }: StudioHeroProps) {
  const founded = company.founded_year;
  const closed = company.closed_year;
  const ended =
    company.status === "CLOSED" || company.status === "DEFUNCT" || company.status === "MERGED";
  const dateRange =
    founded && closed
      ? `${founded} – ${closed}`
      : founded
        ? `${ended ? "Fondé en" : "Depuis"} ${founded}`
        : closed
          ? `Fermé en ${closed}`
          : null;
  const eventCount = company.events?.length ?? 0;

  // CTA "Site officiel" si on a un external_link OFFICIAL.
  const officialLink = company.external_links?.find((l) => l.kind === "OFFICIAL");

  // Cohérence status/parent : si le studio est marqué ACQUIRED ET qu'on a
  // un parent, le badge devient redondant avec le label "Racheté par X" /
  // "Filiale de X" qui porte la même info de manière plus utile (clic vers
  // la fiche parent). On masque le badge dans ce cas. Pour CLOSED / MERGED
  // / DEFUNCT, on garde le badge car il porte une info temporelle distincte
  // (le studio n'existe plus indépendamment, info que le parent_relation
  // seul ne donne pas).
  const showStatusBadge = company.status && !(company.status === "ACQUIRED" && company.parent);

  // Description : tronquée à 3 lignes par défaut. Si le contenu déborde,
  // on expose un bouton "Lire plus" → "Réduire". Mesure via `scrollHeight
  // > clientHeight` quand line-clamp-3 est actif (pattern standard).
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  useLayoutEffect(() => {
    const el = descriptionRef.current;
    if (!el || !company.description) return;
    // Mesure uniquement quand le clamp est actif (état non-expanded).
    // +1 pour rounding subpixel : line-height float / device pixel ratio.
    if (isExpanded) return;
    const measure = () => setIsOverflowing(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [company.description, isExpanded]);

  return (
    <header className="relative isolate rounded-modal bg-bg-elevated">
      <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 p-4 sm:gap-x-5 sm:p-6 md:w-3/4 lg:w-2/3 lg:p-8">
        <TaxonomyMark
          hero
          name={company.name}
          logo={company.logo_url}
          className="size-12 border-text-faint/40 bg-bg-card text-3xl sm:row-span-2 sm:size-20 sm:text-5xl lg:size-24"
        />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:self-end">
          <h1 className="h-display-xl text-balance">{company.name}</h1>
          {showStatusBadge && company.status && <StudioStatusBadge status={company.status} />}
        </div>
        <div className="col-span-2 mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-text-muted tabular-nums sm:col-span-1 sm:gap-x-4 sm:self-start">
          {company.country && (
            <span className="inline-flex items-center gap-1.5">
              {company.country.flag_url ? (
                <img
                  src={company.country.flag_url}
                  onError={(event) => {
                    event.currentTarget.hidden = true;
                  }}
                  alt=""
                  width={20}
                  height={14}
                  className="h-3.5 w-5 rounded-sm object-cover"
                />
              ) : (
                <MapPin size={ICON_SIZE.sm} aria-hidden />
              )}
              {company.country.name}
            </span>
          )}
          {dateRange && (
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={ICON_SIZE.sm} aria-hidden />
              {dateRange}
            </span>
          )}
          {company.games_count > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Gamepad2 size={ICON_SIZE.sm} aria-hidden />
              {company.games_count} {pluralize(company.games_count, "jeu", "jeux")}
            </span>
          )}
          {company.parent && (
            <span>
              {parentRelationLabel(company.parent_relation)}{" "}
              <Link
                to={`/studios/${company.parent.slug}`}
                className="font-medium text-text underline decoration-text-faint hover:text-accent"
              >
                {company.parent.name}
              </Link>
            </span>
          )}
        </div>

        {company.description ? (
          <div className="col-span-2 mt-4 max-w-prose sm:col-start-2 sm:col-span-1">
            <p
              ref={descriptionRef}
              className={cn(
                "text-pretty text-sm text-text-muted leading-relaxed sm:text-base",
                !isExpanded && "line-clamp-3",
              )}
            >
              {company.description}
            </p>
            {isOverflowing ? (
              <button
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                aria-expanded={isExpanded}
                className="min-h-11 font-medium text-accent text-sm hover:underline"
              >
                {isExpanded ? "Réduire" : "Lire plus"}
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="col-span-2 mt-4 flex flex-wrap items-center gap-2 sm:col-start-2 sm:col-span-1 sm:gap-3">
          {eventCount > 0 && (
            <a href="#histoire" className="action-secondary gap-1.5 px-3">
              <History size={ICON_SIZE.sm} aria-hidden />
              Histoire{" "}
              <span className="font-normal text-text-muted tabular-nums">({eventCount})</span>
            </a>
          )}
          {officialLink ? (
            <a
              href={officialLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className="action-secondary gap-1.5 px-3"
            >
              <ExternalLink size={ICON_SIZE.sm} strokeWidth={2} aria-hidden="true" />
              <span className={eventCount ? "max-[380px]:sr-only" : undefined}>Site officiel</span>
            </a>
          ) : null}

          <ReportTrigger
            target={{ kind: "company", id: company.id, label: company.name }}
            className={
              eventCount || officialLink
                ? "justify-center rounded-button max-sm:size-11 max-sm:bg-bg-chip max-sm:[&>span]:sr-only"
                : undefined
            }
          />
        </div>
      </div>
      {/* Décor éditorial GameStackr. Le texte reste sur un fond encre même
          si le logo ou la description manque. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]"
      >
        <PlaceholderImage
          slug={company.slug ?? company.name}
          name=""
          aspectRatio="landscape"
          className="absolute inset-y-0 right-0 h-full w-full rounded-none md:w-3/5"
          sizes="(min-width: 1680px) 970px, (min-width: 768px) 60vw, 100vw"
        />
        <div className="absolute inset-0 bg-linear-to-r from-bg-elevated via-bg-elevated/85 to-bg-elevated/60 md:from-40% md:via-70% md:to-transparent md:to-95% lg:via-62% lg:to-85%" />
        <div className="absolute inset-0 bg-linear-to-t from-bg-elevated via-bg-elevated/70 to-transparent md:hidden" />
      </div>
    </header>
  );
}

/** Labels FR pour le champ parent_relation. Aligné sur l'enum backend. */
function parentRelationLabel(relation: string | null | undefined): string {
  switch (relation) {
    case "OWNED_BY":
      return "Propriété de";
    case "SUBSIDIARY_OF":
      return "Filiale de";
    case "ACQUIRED_BY":
      return "Racheté par";
    case "DIVISION_OF":
      return "Division de";
    case "PUBLISHED_BY":
      return "Édité par";
    default:
      return "Rattaché à";
  }
}

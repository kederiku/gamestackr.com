import type { components } from "@gamestackr/api-types";
import { ExternalLink } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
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
  const dateRange =
    founded && closed ? `${founded} – ${closed}` : founded ? `Depuis ${founded}` : null;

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
    <header className="flex flex-col items-start gap-4 sm:flex-row sm:gap-7">
      <TaxonomyMark name={company.name} logo={company.logo_url} hero />
      <div className="w-full min-w-0 flex-1">
        <h1 className="h-display-xl">{company.name}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-meta">
          {company.country ? (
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
              ) : null}
              <span>{company.country.name}</span>
            </span>
          ) : null}
          {dateRange ? (
            <>
              {company.country ? <Dot /> : null}
              <span className="tabular-nums">{dateRange}</span>
            </>
          ) : null}
          {showStatusBadge && company.status ? (
            <>
              {company.country || dateRange ? <Dot /> : null}
              <StudioStatusBadge status={company.status} />
            </>
          ) : null}
          {company.parent ? (
            <>
              {company.country || dateRange || (showStatusBadge && company.status) ? <Dot /> : null}
              <span className="inline-flex flex-wrap items-baseline gap-1.5">
                <span className="text-text-dim">
                  {parentRelationLabel(company.parent_relation)}
                </span>
                <Link
                  to={`/studios/${company.parent.slug}`}
                  className="font-medium text-text underline decoration-text-faint hover:text-accent"
                >
                  {company.parent.name}
                </Link>
              </span>
            </>
          ) : null}
        </div>

        {company.description ? (
          <div className="mt-4 max-w-prose">
            <p
              ref={descriptionRef}
              className={cn(
                "text-[15px] text-text-muted leading-relaxed sm:text-base",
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

        {/* Signalement — dans le hero, visible sans scroll. Action secondaire
         *  (style discret) mais placée dans la zone d'identité principale
         *  pour une découvrabilité immédiate (objectif produit). */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {officialLink ? (
            <a
              href={officialLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className="action-secondary"
            >
              <ExternalLink size={ICON_SIZE.sm} strokeWidth={2} aria-hidden="true" />
              Site officiel
            </a>
          ) : null}

          <ReportTrigger target={{ kind: "company", id: company.id, label: company.name }} />
        </div>
      </div>
    </header>
  );
}

function Dot() {
  return (
    <span className="text-text-dim/60" aria-hidden="true">
      ·
    </span>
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

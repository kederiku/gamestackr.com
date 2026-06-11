import type { components } from "@gamestackr/api-types";
import { ExternalLink } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ReportTrigger } from "@/feedback/ReportTrigger";
import { cn } from "@/lib/cn";
import { ICON_SIZE } from "@/lib/icons";
import { StudioStatusBadge } from "./StudioStatusBadge";

type CompanyDetail = components["schemas"]["CompanyDetail"];

interface StudioHeroProps {
  company: CompanyDetail;
}

/**
 * Hero éditorial de la fiche studio — logo + nom + meta + CTA + description.
 *
 * WHY : pattern Letterboxd Director / Wikipedia infobox sobre. Identité du
 *   studio en premier (gros logo + nom display géant), métadonnées factuelles
 *   (pays + dates + statut), CTA Site officiel, description courte intégrée
 *   au hero. Les sections riches (stats, timeline, jeux) viennent après.
 * STRUCTURE :
 *   - Logo carré 200×200 desktop (160 mobile) avec ring + shadow profonde
 *   - Eyebrow "Studio" + h1 nom display géant
 *   - Meta-line : pays drapeau + dates + status + parent inline
 *     - Si `status=ACQUIRED` ET parent existe : le badge est masqué pour
 *       éviter la redondance avec "Racheté par X" (le label parent porte
 *       déjà l'info de manière plus informative).
 *   - CTA Site officiel (external_link `OFFICIAL`)
 *   - Description courte sous le CTA, tronquée à 3 lignes + toggle
 *     "Lire plus / Réduire" si la prose déborde (mesure via ref).
 * DEPS :
 *   - Props : `company` (CompanyDetail)
 *   - `StudioStatusBadge` (composant frère), `ICON_SIZE` (lib)
 */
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
    if (!isExpanded) {
      setIsOverflowing(el.scrollHeight > el.clientHeight + 1);
    }
  }, [company.description, isExpanded]);

  return (
    <header className="flex flex-col items-center gap-7 text-center sm:flex-row sm:items-start sm:gap-10 sm:text-left">
      {/* Logo carré dominant — 200×200 desktop. Pose le ton "studio mark"
       *  immédiatement reconnaissable (signature visuelle première). Ring
       *  subtle + shadow profonde pour le décoller du fond. Placeholder
       *  gradient si pas de logo. */}
      <div
        className={cn(
          "shrink-0 overflow-hidden rounded-2xl ring-1 ring-white/[0.06]",
          "shadow-[0_24px_48px_-12px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.04)]",
        )}
      >
        {company.logo_url ? (
          <img
            src={company.logo_url}
            alt={`Logo ${company.name}`}
            width={200}
            height={200}
            className="size-[160px] rounded-2xl bg-bg-elevated object-contain p-2 sm:size-[180px] lg:size-[200px]"
            loading="eager"
            fetchPriority="high"
          />
        ) : (
          <StudioLogoPlaceholder name={company.name} />
        )}
      </div>

      <div className="flex min-w-0 max-w-3xl flex-1 flex-col items-center sm:items-start">
        {/* Groupe 1 : identité (eyebrow → h1 → meta-line + parent inline).
         *  Espacements serrés à l'intérieur (gap-2/3) pour qu'ils forment
         *  un bloc cohérent. */}
        <p className="font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]">
          Studio
        </p>
        <h1 className="mt-2 font-display font-semibold text-text text-[clamp(2.5rem,5.5vw,4.5rem)] leading-[1] -tracking-[0.035em]">
          {company.name}
        </h1>

        {/* Meta-line étendue : pays + drapeau · dates · status · "Division
         *  de X" (le parent est intégré ici comme une 4e info plutôt que
         *  d'avoir sa propre ligne isolée). Tout sur la même ligne logique
         *  pour un rythme visuel compact. Wrap si trop long. */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 font-medium font-mono text-[12px] text-text-muted tracking-[0.04em] sm:justify-start">
          {company.country ? (
            <span className="inline-flex items-center gap-1.5">
              {company.country.flag_url ? (
                <img
                  src={company.country.flag_url}
                  alt=""
                  width={20}
                  height={14}
                  className="h-[14px] w-[20px] rounded-[2px] object-cover ring-1 ring-white/[0.06]"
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
              <span className="inline-flex items-baseline gap-1.5">
                <span className="text-text-dim">
                  {parentRelationLabel(company.parent_relation)}
                </span>
                <Link
                  to={`/studios/${company.parent.slug}`}
                  className="font-medium text-text decoration-text-dim/40 underline-offset-4 transition-colors hover:text-accent-to hover:decoration-accent-to/60 hover:underline"
                >
                  {company.parent.name}
                </Link>
              </span>
            </>
          ) : null}
        </div>

        {/* Groupe 2 : action + description. Espacement plus généreux du
         *  groupe identité (mt-6) pour respiration claire. */}
        {officialLink ? (
          <a
            href={officialLink.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-pill bg-bg-card px-4 font-medium text-[13px] text-text-muted ring-1 ring-white/[0.06] transition-[background-color,color,box-shadow] hover:bg-bg-elevated hover:text-text hover:ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/60 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          >
            <ExternalLink size={ICON_SIZE.sm} strokeWidth={2} aria-hidden="true" />
            Site officiel
          </a>
        ) : null}

        {/* Description : ~60ch pour la lisibilité prose. Tronquée à 3
         *  lignes par défaut + bouton "Lire plus" si overflow. Skip
         *  gracieux si description vide backend. */}
        {company.description ? (
          <div className="mt-6 max-w-[60ch]">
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
                className="mt-2 inline-flex items-center font-medium font-mono text-[11px] text-accent-to uppercase tracking-[0.12em] transition-colors hover:text-accent-from focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/40 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              >
                {isExpanded ? "Réduire" : "Lire plus"}
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Signalement — dans le hero, visible sans scroll. Action secondaire
         *  (style discret) mais placée dans la zone d'identité principale
         *  pour une découvrabilité immédiate (objectif produit). */}
        <div className="mt-6">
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

interface StudioLogoPlaceholderProps {
  name: string;
}

/** Placeholder logo : initiale du nom dans un dégradé chaud
 *  (orange→rouge) pour matcher la signature "studio mark" du design.
 *  Responsive sizing aligné sur l'<img> ci-dessus (160 mobile → 200 lg). */
function StudioLogoPlaceholder({ name }: StudioLogoPlaceholderProps) {
  const initial = (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();
  return (
    <div className="flex size-[160px] items-center justify-center rounded-2xl bg-gradient-to-br from-studio-mark-from via-studio-mark-via to-studio-mark-to sm:size-[180px] lg:size-[200px]">
      <span className="text-shadow-card font-bold text-[68px] text-white sm:text-[78px] lg:text-[84px]">
        {initial}
      </span>
    </div>
  );
}

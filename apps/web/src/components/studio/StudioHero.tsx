import type { components } from "@gamestackr/api-types";
import { ExternalLink } from "lucide-react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";
import { StudioStatusBadge } from "./StudioStatusBadge";

type CompanyDetail = components["schemas"]["CompanyDetail"];

interface StudioHeroProps {
  company: CompanyDetail;
}

/**
 * Hero éditorial de la fiche studio — logo + nom + meta + CTA site officiel.
 *
 * WHY : pattern Letterboxd Director / Wikipedia infobox sobre. Identité du
 *   studio en premier (logo + nom), métadonnées factuelles compactes
 *   (pays + dates + statut), parent en ligne discrète, CTA Site officiel
 *   si présent. Les sections riches (timeline, jeux) viennent après.
 * STRUCTURE :
 *   - Logo 120×120 (ou placeholder gradient initiale) avec ring + soft shadow
 *   - Eyebrow "Studio" + h1 nom + meta-line (pays + dates + status)
 *   - Ligne parent "Filiale de X" / "Propriété de X" (libellé FR par
 *     `parentRelationLabel` mappé sur l'enum backend)
 *   - CTA Site officiel (external_link `OFFICIAL`)
 * DEPS :
 *   - Props : `company` (CompanyDetail)
 *   - `StudioStatusBadge` (composant frère)
 */
export function StudioHero({ company }: StudioHeroProps) {
  const founded = company.founded_year;
  const closed = company.closed_year;
  const dateRange =
    founded && closed
      ? `${founded} – ${closed}`
      : founded
        ? `Depuis ${founded}`
        : null;

  // CTA "Site officiel" si on a un external_link OFFICIAL.
  const officialLink = company.external_links?.find((l) => l.kind === "OFFICIAL");

  return (
    <header className="flex flex-col items-center gap-7 text-center sm:flex-row sm:items-start sm:text-left">
      {/* Logo : wrappé avec ring + soft shadow pour le décoller du fond
       *  (cf. pattern CreatorHero post-polish). Placeholder si null. */}
      <div
        className={cn(
          "shrink-0 overflow-hidden rounded-2xl p-1 ring-1 ring-bg-divider/50",
          "shadow-[0_4px_24px_-8px_rgba(0,0,0,0.35)]",
        )}
      >
        {company.logo_url ? (
          <img
            src={company.logo_url}
            alt={`Logo ${company.name}`}
            width={120}
            height={120}
            className="size-[120px] rounded-xl bg-bg-elevated object-contain"
            loading="eager"
            // biome-ignore lint/style/useNamingConvention: HTML attribute name
            fetchPriority="high"
          />
        ) : (
          <StudioLogoPlaceholder name={company.name} size={120} />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col items-center gap-3 sm:items-start">
        <p className="font-medium text-text-dim text-[11px] uppercase tracking-[0.18em]">
          Studio
        </p>
        <h1 className="font-bold text-text text-3xl leading-[1.1] -tracking-[0.02em] sm:text-4xl">
          {company.name}
        </h1>

        {/* Meta-line : pays + drapeau, dates, status. Affichage gracieux —
         *  chaque morceau est optionnel. */}
        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-2 text-sm text-text-muted sm:justify-start">
          {company.country ? (
            <Link
              to={`/countries/${company.country.slug}`}
              className="inline-flex items-center gap-1.5 underline decoration-transparent underline-offset-4 transition-colors hover:decoration-text-dim/60"
            >
              {company.country.flag_url ? (
                <img
                  src={company.country.flag_url}
                  alt=""
                  width={20}
                  height={14}
                  className="h-[14px] w-[20px] rounded-[2px] object-cover ring-1 ring-bg-divider/40"
                />
              ) : null}
              <span>{company.country.name}</span>
            </Link>
          ) : null}
          {dateRange ? (
            <>
              {company.country ? <Dot /> : null}
              <span className="tabular-nums">{dateRange}</span>
            </>
          ) : null}
          {company.status ? (
            <>
              {company.country || dateRange ? <Dot /> : null}
              <StudioStatusBadge status={company.status} />
            </>
          ) : null}
        </div>

        {/* Parent : ligne discrète sous la meta-line. */}
        {company.parent ? (
          <p className="text-sm text-text-muted">
            <span className="text-text-dim">{parentRelationLabel(company.parent_relation)}</span>{" "}
            <Link
              to={`/studios/${company.parent.slug}`}
              className="font-medium text-text underline decoration-text-dim/40 underline-offset-4 transition-colors hover:decoration-text-dim"
            >
              {company.parent.name}
            </Link>
          </p>
        ) : null}

        {officialLink ? (
          <a
            href={officialLink.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex h-10 items-center gap-2 rounded-button border border-bg-divider/60 bg-bg-elevated/60 px-4 font-medium text-sm text-text transition-colors hover:border-text-dim hover:bg-bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/60 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          >
            <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
            Site officiel
          </a>
        ) : null}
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
  size: number;
}

/** Placeholder logo : initiale du nom dans un dégradé violet/bleu.
 *  Pattern proche de PlaceholderImage variant="initial" mais inline pour
 *  contrôler le rounded-xl et le sizing exact attendu par le hero. */
function StudioLogoPlaceholder({ name, size }: StudioLogoPlaceholderProps) {
  const initial = (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();
  return (
    <div
      style={{ width: size, height: size }}
      className="flex items-center justify-center rounded-xl bg-gradient-to-br from-accent-from to-accent-to"
    >
      <span
        className="text-shadow-card font-bold text-white"
        style={{ fontSize: size * 0.42 }}
      >
        {initial}
      </span>
    </div>
  );
}

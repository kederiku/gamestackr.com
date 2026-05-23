import type { components } from "@gamestackr/api-types";
import { ExternalLink } from "lucide-react";
import { Fragment, useMemo } from "react";
import { Link } from "react-router";
import { Chip } from "@/components/Chip";
import { type AlternativeName, groupAlternativeNames } from "@/lib/alternative-names";
import { cn } from "@/lib/cn";
import { EXTERNAL_LINK_ICONS, EXTERNAL_LINK_LABELS } from "./externalLinks";
import { MetaBadges } from "./MetaBadges";

type GameDetail = components["schemas"]["GameDetail"];
type PlatformMini = components["schemas"]["PlatformMini"];

interface GameMetaSidebarProps {
  game: GameDetail;
}

// Tokens typo de la sidebar — centralisés ici pour cohérence avec les
// autres eyebrows du DS (`.eyebrow` global utilise les mêmes valeurs).
const LABEL = "font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]";
const _VALUE = "text-[14px] text-text font-medium";
const VALUE_MUTED = "text-[14px] text-text-muted";
// Padding plus généreux (py-4) + divider plus subtil (white/[0.04]).
const ROW = "py-4 first:pt-0 last:pb-0";

const DATE_FMT_LONG = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/**
 * Sidebar "facts panel" de la fiche jeu (style Letterboxd/IMDb).
 *
 * WHY : répond aux questions factuelles (date, studio, plateformes, scores…)
 *   sans scroll, libère la section "Détails" pour le contenu éditorial.
 *   Sections vides entièrement omises — jamais "—" en placeholder.
 * STRUCTURE :
 *   - Definition list sémantique (`<dl>`) — accessible, indexable
 *   - Rows : date sortie, statut, catégorie, plateformes, studios,
 *     éditeurs, score, classification, liens externes
 *   - Le wrapper sticky / accordion est géré par le caller (route) —
 *     ce composant rend uniquement le `<dl>`, donc réutilisable en
 *     desktop sticky ET en mobile accordion
 * DEPS :
 *   - Props : `game` (GameDetail, contient toutes les méta nested)
 *   - `groupAlternativeNames` (lib/) pour les noms alternatifs
 *   - `MetaBadges` (sous-composant)
 *   - `EXTERNAL_LINK_LABELS` / `_ICONS` (externalLinks.ts co-localisé)
 */
export function GameMetaSidebar({ game }: GameMetaSidebarProps) {
  const developers = useMemo(
    () => (game.companies ?? []).filter((c) => c.role === "DEVELOPER"),
    [game.companies],
  );
  const publishers = useMemo(
    () => (game.companies ?? []).filter((c) => c.role === "PUBLISHER"),
    [game.companies],
  );

  // Plateformes déduites des releases, dédupliquées par id et triées
  // dans l'ordre d'apparition (qui reflète l'ordre serveur — souvent les
  // plateformes les plus pertinentes en premier).
  const platforms = useMemo<PlatformMini[]>(() => {
    const seen = new Set<number>();
    const result: PlatformMini[] = [];
    for (const r of game.releases ?? []) {
      if (!r.platform) continue;
      if (seen.has(r.platform.id)) continue;
      seen.add(r.platform.id);
      result.push(r.platform);
    }
    return result;
  }, [game.releases]);

  // Date de sortie la plus ancienne (ISO se trie lexicographiquement OK).
  const earliestReleaseDate = useMemo(() => {
    const dates = (game.releases ?? [])
      .map((r) => r.release_date)
      .filter((d): d is string => Boolean(d));
    if (dates.length === 0) return null;
    return [...dates].sort()[0] ?? null;
  }, [game.releases]);

  // `alternative_names` pas encore typé dans api-types — cast local en
  // attendant `make gen-types`. Cf. note dans GameHero / SectionDetails.
  const alternativeNames = (game as unknown as { alternative_names?: AlternativeName[] })
    .alternative_names;
  const aliases = useMemo(
    () => groupAlternativeNames(alternativeNames).aliases,
    [alternativeNames],
  );

  const collections = game.part_of_collections ?? [];
  const genres = game.genres ?? [];
  const franchises = game.franchises ?? [];
  const ageRatings = game.age_ratings ?? [];
  const externalLinks = game.external_links ?? [];

  const fullDateLabel = useMemo(() => {
    if (!earliestReleaseDate) return null;
    try {
      return DATE_FMT_LONG.format(new Date(earliestReleaseDate));
    } catch {
      return null;
    }
  }, [earliestReleaseDate]);

  // Évite de rendre un <dl> vide (sidebar omise complètement si le jeu
  // n'a aucune méta — cas marginal mais propre).
  const hasAnything =
    game.first_release_year != null ||
    developers.length > 0 ||
    publishers.length > 0 ||
    platforms.length > 0 ||
    genres.length > 0 ||
    franchises.length > 0 ||
    ageRatings.length > 0 ||
    aliases.length > 0 ||
    collections.length > 0 ||
    externalLinks.length > 0;

  if (!hasAnything) return null;

  return (
    // Wrapper card "panneau facts" : border subtle + bg légèrement
    // élevé + radius/padding généreux → effet panel pro vs `<dl>` plat.
    // Divider entre rows passe en `white/[0.04]` (vs bg-divider/30) :
    // plus subtle, ne segmente pas trop visuellement.
    <dl className="divide-y divide-white/[0.04] rounded-card border border-white/[0.05] bg-white/[0.02] p-5 sm:p-6">
      {game.first_release_year != null ? (
        <div className={ROW}>
          <dt className={LABEL}>Première sortie</dt>
          {/* Année en display big (28px) — pattern "fact panel" Letterboxd
           *  où la donnée principale est mise en avant typographiquement. */}
          <dd className="mt-1.5 font-display font-semibold text-[28px] text-text leading-none -tracking-[0.02em] tabular-nums">
            {game.first_release_year}
          </dd>
          {fullDateLabel ? (
            <dd className="mt-1.5 font-mono text-[11.5px] text-text-dim tabular-nums">
              {fullDateLabel}
            </dd>
          ) : null}
        </div>
      ) : null}

      {developers.length > 0 ? (
        <div className={ROW}>
          <dt className={LABEL}>{developers.length > 1 ? "Studios" : "Studio"}</dt>
          <dd className={cn("mt-1.5 leading-relaxed", VALUE_MUTED)}>
            {developers.map((c, i) => (
              <Fragment key={c.company.id}>
                {i > 0 ? <span className="text-text-dim"> · </span> : null}
                <Link
                  to={`/studios/${c.company.slug}`}
                  className="text-text underline decoration-transparent underline-offset-4 transition-[text-decoration-color] hover:decoration-accent-to/60"
                >
                  {c.company.name}
                </Link>
              </Fragment>
            ))}
          </dd>
        </div>
      ) : null}

      {publishers.length > 0 ? (
        <div className={ROW}>
          <dt className={LABEL}>{publishers.length > 1 ? "Éditeurs" : "Éditeur"}</dt>
          <dd className={cn("mt-1.5 leading-relaxed", VALUE_MUTED)}>
            {publishers.map((c, i) => (
              <Fragment key={c.company.id}>
                {i > 0 ? <span className="text-text-dim"> · </span> : null}
                <Link
                  to={`/studios/${c.company.slug}`}
                  className="text-text underline decoration-transparent underline-offset-4 transition-[text-decoration-color] hover:decoration-accent-to/60"
                >
                  {c.company.name}
                </Link>
              </Fragment>
            ))}
          </dd>
        </div>
      ) : null}

      {platforms.length > 0 ? (
        <div className={ROW}>
          <dt className={LABEL}>
            Plateformes{" "}
            <span className="font-normal text-text-dim/70 tabular-nums normal-case tracking-normal">
              ({platforms.length})
            </span>
          </dt>
          <dd className="mt-2 flex flex-wrap gap-1.5">
            {platforms.map((p) => (
              <Chip
                key={p.id}
                size="sm"
                label={p.abbreviation || p.name}
                to={`/platforms/${p.slug}`}
              />
            ))}
          </dd>
        </div>
      ) : null}

      {genres.length > 0 ? (
        <div className={ROW}>
          <dt className={LABEL}>Genres</dt>
          <dd className="mt-2 flex flex-wrap gap-1.5">
            {genres.map((g) => (
              <Chip key={g.id} size="sm" label={g.name} to={`/genres/${g.slug}`} />
            ))}
          </dd>
        </div>
      ) : null}

      {franchises.length > 0 ? (
        <div className={ROW}>
          <dt className={LABEL}>{franchises.length > 1 ? "Franchises" : "Franchise"}</dt>
          <dd className="mt-2 flex flex-wrap gap-1.5">
            {franchises.map((f, i) => (
              <Chip
                key={f.id}
                size="sm"
                label={f.name}
                to={`/franchises/${f.slug}`}
                // La 1ère franchise est déjà breadcrumbée → semibold pour
                // signaler l'ancrage canonique (Letterboxd-style).
                className={i === 0 ? "font-semibold" : undefined}
              />
            ))}
          </dd>
        </div>
      ) : null}

      {ageRatings.length > 0 ? (
        <div className={ROW}>
          <dt className={LABEL}>Classifications</dt>
          <dd className="mt-2">
            <MetaBadges ageRatings={ageRatings} size="md" />
          </dd>
        </div>
      ) : null}

      {aliases.length > 0 ? (
        <div className={ROW}>
          <dt className={LABEL}>Acronymes</dt>
          <dd className="mt-2 flex flex-wrap gap-1.5">
            {aliases.map((a) => (
              <span
                key={`${a.kind}-${a.language}-${a.name}`}
                title={a.comment || undefined}
                className="inline-flex items-center rounded-pill border border-white/[0.06] bg-white/[0.03] px-2 py-0.5 font-medium font-mono text-[11px] text-text"
              >
                {a.name}
              </span>
            ))}
          </dd>
        </div>
      ) : null}

      {collections.length > 0 ? (
        <div className={ROW}>
          <dt className={LABEL}>Aussi disponible dans</dt>
          <dd className={cn("mt-1.5 leading-relaxed", VALUE_MUTED)}>
            {collections.map((c, i) => (
              <Fragment key={c.id}>
                {i > 0 ? <span className="text-text-dim"> · </span> : null}
                <Link
                  to={`/games/${c.slug}`}
                  className="text-text underline decoration-transparent underline-offset-4 transition-[text-decoration-color] hover:decoration-accent-to/60"
                >
                  {c.name}
                </Link>
              </Fragment>
            ))}
          </dd>
        </div>
      ) : null}

      {externalLinks.length > 0 ? (
        <div className={ROW}>
          <dt className={LABEL}>Liens</dt>
          {/* Liens externes en chips horizontales — pattern "outbound" Steam
           *  / IGDB / Wikipedia / site officiel. Plus compact que la stack
           *  verticale précédente (qui prenait beaucoup de hauteur), et plus
           *  proche du look "boutons d'action" du design. */}
          <dd className="mt-2.5 flex flex-wrap gap-1.5">
            {externalLinks.map((link) => {
              const Icon = EXTERNAL_LINK_ICONS[link.kind];
              return (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  // noopener / noreferrer : protection tabnabbing + privacy.
                  rel="noopener noreferrer"
                  className="group/extlink inline-flex h-8 items-center gap-1.5 rounded-pill border border-white/[0.06] bg-white/[0.03] px-3 font-medium text-[12px] text-text-muted transition-[border-color,background-color,color] hover:border-white/[0.12] hover:bg-white/[0.06] hover:text-text"
                >
                  <Icon
                    size={13}
                    strokeWidth={2}
                    aria-hidden="true"
                    className="text-text-dim transition-colors group-hover/extlink:text-text-muted"
                  />
                  <span>{EXTERNAL_LINK_LABELS[link.kind]}</span>
                  <ExternalLink
                    size={11}
                    strokeWidth={2}
                    aria-hidden="true"
                    className="text-text-dim/60 transition-colors group-hover/extlink:text-text-dim"
                  />
                </a>
              );
            })}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

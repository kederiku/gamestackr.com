import type { components } from "@gamestackr/api-types";
import { EXTERNAL_LINK_LABELS, groupAlternativeNames, pluralize } from "@gamestackr/utils";
import { ExternalLink } from "lucide-react";
import { Fragment, useMemo } from "react";
import { Link } from "react-router";
import { Chip } from "@/components/Chip";
import { cn } from "@/lib/cn";
import { EXTERNAL_LINK_ICONS } from "./externalLinks";
import { MetaBadges } from "./MetaBadges";

type GameDetail = components["schemas"]["GameDetail"];
type PlatformMini = components["schemas"]["PlatformMini"];

interface GameMetaSidebarProps {
  game: GameDetail;
}

const LABEL = "text-sm font-medium text-text-muted";
const VALUE_MUTED = "text-sm text-text-muted";
const CHIP = "max-w-full min-h-9 whitespace-normal wrap-anywhere text-sm";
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
 *   - `groupAlternativeNames` (@gamestackr/utils) pour les noms alternatifs
 *   - `MetaBadges` (sous-composant)
 *   - `EXTERNAL_LINK_LABELS` (@gamestackr/utils, partagé web/mobile) +
 *     `EXTERNAL_LINK_ICONS` (externalLinks.ts co-localisé, lucide web-only)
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

  const aliases = useMemo(
    () => groupAlternativeNames(game.alternative_names).aliases,
    [game.alternative_names],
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
    <dl className="divide-y divide-bg-divider wrap-anywhere rounded-card border border-bg-divider bg-bg-elevated p-4 sm:p-5">
      {game.first_release_year != null ? (
        <div className={ROW}>
          <dt className={LABEL}>Première sortie</dt>
          {/* Année en display big (28px) — pattern "fact panel" Letterboxd
           *  où la donnée principale est mise en avant typographiquement. */}
          <dd className="h-display-lg mt-1.5 tabular-nums">{game.first_release_year}</dd>
          {fullDateLabel ? (
            <dd className="mt-1.5 text-sm text-text-dim tabular-nums">{fullDateLabel}</dd>
          ) : null}
        </div>
      ) : null}

      {developers.length > 0 ? (
        <div className={ROW}>
          <dt className={LABEL}>{pluralize(developers.length, "Studio")}</dt>
          <dd className={cn("mt-1.5 leading-relaxed", VALUE_MUTED)}>
            {developers.map((c, i) => (
              <Fragment key={c.company.id}>
                {i > 0 ? <span className="text-text-dim"> · </span> : null}
                <Link
                  to={`/studios/${c.company.slug}`}
                  className="text-text underline decoration-text-faint hover:text-accent"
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
          <dt className={LABEL}>{pluralize(publishers.length, "Éditeur")}</dt>
          <dd className={cn("mt-1.5 leading-relaxed", VALUE_MUTED)}>
            {publishers.map((c, i) => (
              <Fragment key={c.company.id}>
                {i > 0 ? <span className="text-text-dim"> · </span> : null}
                <Link
                  to={`/studios/${c.company.slug}`}
                  className="text-text underline decoration-text-faint hover:text-accent"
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
            <span className="font-normal text-text-dim tabular-nums normal-case tracking-normal">
              ({platforms.length})
            </span>
          </dt>
          <dd className="mt-2 flex flex-wrap gap-1.5">
            {platforms.map((p) => (
              <Chip
                key={p.id}
                size="sm"
                className={CHIP}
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
              <Chip key={g.id} size="sm" className={CHIP} label={g.name} to={`/genres/${g.slug}`} />
            ))}
          </dd>
        </div>
      ) : null}

      {franchises.length > 0 ? (
        <div className={ROW}>
          <dt className={LABEL}>{pluralize(franchises.length, "Franchise")}</dt>
          <dd className="mt-2 flex flex-wrap gap-1.5">
            {franchises.map((f, i) => (
              <Chip
                key={f.id}
                size="sm"
                label={f.name}
                to={`/franchises/${f.slug}`}
                // La 1ère franchise est déjà breadcrumbée → semibold pour
                // signaler l'ancrage canonique (Letterboxd-style).
                className={cn(CHIP, i === 0 && "font-semibold")}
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
                className="inline-flex items-center rounded-button bg-bg-chip px-2 py-1 font-medium text-sm text-text"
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
                  className="text-text underline decoration-text-faint hover:text-accent"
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
                  className="group/extlink action-secondary max-w-full px-3"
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
                    className="text-text-dim transition-colors group-hover/extlink:text-text-dim"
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

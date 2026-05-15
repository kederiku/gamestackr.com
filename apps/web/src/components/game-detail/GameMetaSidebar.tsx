import type { components } from "@gamestackr/api-types";
import {
  BookOpen,
  Database,
  ExternalLink,
  Gamepad2,
  Globe,
  ShoppingBag,
} from "lucide-react";
import { Fragment, useMemo } from "react";
import { Link } from "react-router";
import { Chip } from "@/components/Chip";
import { type AlternativeName, groupAlternativeNames } from "@/lib/alternative-names";
import { cn } from "@/lib/cn";
import { MetaBadges } from "./MetaBadges";

type GameDetail = components["schemas"]["GameDetail"];
type PlatformMini = components["schemas"]["PlatformMini"];
type ExternalLinkKind = components["schemas"]["GameExternalLinkKindEnum"];

/** Mapping kind → libellé court affiché à l'utilisateur. */
const EXTERNAL_LINK_LABELS: Record<ExternalLinkKind, string> = {
  STEAM: "Steam",
  EPIC: "Epic Games",
  GOG: "GOG",
  NINTENDO: "Nintendo eShop",
  PLAYSTATION: "PlayStation Store",
  XBOX: "Xbox / Microsoft Store",
  WIKIPEDIA: "Wikipédia",
  IGDB: "IGDB",
  OFFICIAL: "Site officiel",
  OTHER: "Lien externe",
};

/** Mapping kind → icône lucide. Les boutiques partagent un `ShoppingBag`
 *  générique (lucide n'a pas de logo brand). On garde des icônes
 *  spécifiques pour les ressources éditoriales (Wikipedia, IGDB, official). */
const EXTERNAL_LINK_ICONS: Record<ExternalLinkKind, typeof ExternalLink> = {
  STEAM: ShoppingBag,
  EPIC: ShoppingBag,
  GOG: ShoppingBag,
  NINTENDO: Gamepad2,
  PLAYSTATION: Gamepad2,
  XBOX: Gamepad2,
  WIKIPEDIA: BookOpen,
  IGDB: Database,
  OFFICIAL: Globe,
  OTHER: ExternalLink,
};

interface GameMetaSidebarProps {
  game: GameDetail;
}

const LABEL = "text-xs uppercase tracking-wider font-medium text-text-dim";
const VALUE = "text-sm text-text font-medium";
const VALUE_MUTED = "text-sm text-text-muted";
const ROW = "py-3.5 first:pt-0 last:pb-0";

const DATE_FMT_LONG = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** Sidebar "facts panel" de la fiche jeu, type Letterboxd/IMDb. Definition
 * list sémantique (`<dl>`) qui répond aux questions factuelles courantes
 * sans scroll, libère la section "Détails" qui contient le contenu éditorial
 * (tags, alt names, DLC).
 *
 * Les sections vides sont entièrement omises (jamais "—" en placeholder).
 *
 * Le wrapper sticky / accordion est géré par le caller (route) — ce
 * composant ne rend QUE le `<dl>` content, ce qui le rend réutilisable
 * desktop sticky et mobile accordion.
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
  const alternativeNames = (
    game as unknown as { alternative_names?: AlternativeName[] }
  ).alternative_names;
  const aliases = useMemo(() => groupAlternativeNames(alternativeNames).aliases, [
    alternativeNames,
  ]);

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
    <dl className="divide-y divide-bg-divider/30">
      {game.first_release_year != null ? (
        <div className={ROW}>
          <dt className={LABEL}>Première sortie</dt>
          <dd className={cn("mt-1.5 tabular-nums", VALUE)}>{game.first_release_year}</dd>
          {fullDateLabel ? (
            <dd className="mt-0.5 text-text-dim text-xs tabular-nums">{fullDateLabel}</dd>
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
                  className="text-text underline decoration-text-dim/40 underline-offset-4 hover:decoration-text"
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
                  className="text-text underline decoration-text-dim/40 underline-offset-4 hover:decoration-text"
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
                className="inline-flex items-center rounded-full bg-bg-elevated px-2 py-0.5 font-medium font-mono text-text text-xs ring-1 ring-bg-divider/40"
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
                  className="text-text underline decoration-text-dim/40 underline-offset-4 hover:decoration-text"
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
          <dd className="mt-2 flex flex-col gap-1.5">
            {externalLinks.map((link) => {
              const Icon = EXTERNAL_LINK_ICONS[link.kind];
              return (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  // noopener / noreferrer : protection tabnabbing + privacy.
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-sm text-text underline decoration-text-dim/40 underline-offset-4 hover:decoration-text"
                >
                  <Icon size={14} strokeWidth={2} aria-hidden="true" className="text-text-dim" />
                  <span>{EXTERNAL_LINK_LABELS[link.kind]}</span>
                  <ExternalLink size={11} strokeWidth={2} aria-hidden="true" className="text-text-dim/60" />
                </a>
              );
            })}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

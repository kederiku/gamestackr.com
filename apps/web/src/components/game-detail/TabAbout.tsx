import type { components } from "@gamestackr/api-types";
import { useState } from "react";
import { Link } from "react-router";
import {
  type AlternativeName,
  groupAlternativeNames,
  hasAnyAlternativeName,
  KIND_LABELS,
} from "@/lib/alternative-names";
import { Chip } from "../Chip";
import { ChipsSection } from "../ChipsSection";

type GameDetail = components["schemas"]["GameDetail"];

interface TabAboutProps {
  game: GameDetail;
}

const TAGS_COLLAPSED_LIMIT = 6;

/** Onglet "À propos" : taxonomie + fabricants + DLC. Tags repliés au-delà
 * de 6, dépliage en place. Studios/Éditeurs en texte simple plutôt qu'en
 * chips séparés pour économiser le scroll.
 *
 * Toutes les navigations passent par `<Link>` (a11y + middle-click + SEO).
 * Les seuls boutons restants sont les toggles UI ("+N autres" / "Réduire"). */
export function TabAbout({ game }: TabAboutProps) {
  const [tagsExpanded, setTagsExpanded] = useState(false);

  const developers = (game.companies ?? []).filter((c) => c.role === "DEVELOPER");
  const publishers = (game.companies ?? []).filter((c) => c.role === "PUBLISHER");

  // On garde le slug pour les hub URLs `/<taxonomy>/<slug>` (canoniques SEO).
  // Le slug est exposé par tous les serializers list/mini de taxonomies.
  const allTags = (game.tags ?? []).map((t) => ({ id: t.id, slug: t.slug, label: t.name }));
  const visibleTags = tagsExpanded ? allTags : allTags.slice(0, TAGS_COLLAPSED_LIMIT);
  const hiddenTagsCount = allTags.length - visibleTags.length;

  // `alternative_names` pas encore typé dans api-types (régénérer via
  // `make gen-types`). Cast vers le type local en attendant.
  const alternativeNames = (
    game as unknown as { alternative_names?: AlternativeName[] }
  ).alternative_names;
  const groupedAltNames = groupAlternativeNames(alternativeNames);
  const showAltNamesSection = hasAnyAlternativeName(groupedAltNames);

  return (
    <div className="space-y-5">
      <ChipsSection
        title="Genres"
        items={(game.genres ?? []).map((g) => ({ id: g.id, label: g.name, slug: g.slug }))}
        getHref={(g) => `/genres/${g.slug}`}
      />
      <ChipsSection
        title="Franchise"
        items={(game.franchises ?? []).map((f) => ({ id: f.id, label: f.name, slug: f.slug }))}
        getHref={(f) => `/franchises/${f.slug}`}
      />
      {allTags.length > 0 ? (
        <section>
          <h2 className="mb-2 font-semibold text-text-muted text-xs uppercase tracking-wider">
            Tags
          </h2>
          <div className="flex flex-wrap gap-2">
            {visibleTags.map((t) => (
              <Chip key={t.id} label={t.label} to={`/tags/${t.slug}`} />
            ))}
            {hiddenTagsCount > 0 ? (
              <Chip
                label={`+${hiddenTagsCount} autres`}
                onClick={() => setTagsExpanded(true)}
                className="bg-bg-elevated text-text-muted hover:bg-bg-chip"
              />
            ) : tagsExpanded && allTags.length > TAGS_COLLAPSED_LIMIT ? (
              <Chip
                label="Réduire"
                onClick={() => setTagsExpanded(false)}
                className="bg-bg-elevated text-text-muted hover:bg-bg-chip"
              />
            ) : null}
          </div>
        </section>
      ) : null}

      {developers.length > 0 || publishers.length > 0 ? (
        <section>
          <h2 className="mb-2 font-semibold text-text-muted text-xs uppercase tracking-wider">
            Studio & éditeur
          </h2>
          <p className="text-sm text-text-muted">
            {developers.length > 0 ? (
              <>
                Développé par{" "}
                {developers.map((c, i) => (
                  <span key={c.company.id}>
                    {i > 0 ? ", " : null}
                    <Link
                      to={`/studios/${c.company.slug}`}
                      className="text-text hover:underline"
                    >
                      {c.company.name}
                    </Link>
                  </span>
                ))}
              </>
            ) : null}
            {developers.length > 0 && publishers.length > 0 ? " · " : null}
            {publishers.length > 0 ? (
              <>
                Édité par{" "}
                {publishers.map((c, i) => (
                  <span key={c.company.id}>
                    {i > 0 ? ", " : null}
                    <Link
                      to={`/studios/${c.company.slug}`}
                      className="text-text hover:underline"
                    >
                      {c.company.name}
                    </Link>
                  </span>
                ))}
              </>
            ) : null}
          </p>
        </section>
      ) : null}

      {game.part_of_collections && game.part_of_collections.length > 0 ? (
        <section>
          <h2 className="mb-2 font-semibold text-text-muted text-xs uppercase tracking-wider">
            Aussi disponible dans
          </h2>
          <ul className="flex flex-wrap gap-2">
            {game.part_of_collections.map((c) => (
              <li key={c.id}>
                <Link
                  to={`/games/${c.slug}`}
                  className="block rounded-lg bg-bg-elevated/60 px-3 py-2 text-sm ring-1 ring-bg-divider/40 transition-colors hover:bg-bg-elevated"
                >
                  <span className="font-medium text-text">{c.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {showAltNamesSection ? (
        <section>
          <h2 className="mb-3 font-semibold text-text-muted text-xs uppercase tracking-wider">
            Aussi connu sous
          </h2>

          {/* --- Acronymes : pills compactes inline (gain de scroll) --- */}
          {groupedAltNames.aliases.length > 0 ? (
            <div className="mb-4">
              <h3 className="mb-1.5 text-text-dim text-xs">Acronymes</h3>
              <div className="flex flex-wrap gap-1.5">
                {groupedAltNames.aliases.map((alt) => (
                  <span
                    key={`${alt.kind}-${alt.language}-${alt.name}`}
                    title={alt.comment || undefined}
                    className="inline-flex items-center rounded-full bg-bg-elevated px-2.5 py-0.5 font-medium font-mono text-text text-xs ring-1 ring-bg-divider/40"
                  >
                    {alt.name}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {/* --- Localizations : lignes pleines, kind italique en small caps --- */}
          {groupedAltNames.localizations.length > 0 ? (
            <div className="mb-4">
              <h3 className="mb-1.5 text-text-dim text-xs">Dans d'autres langues</h3>
              <ul className="space-y-1.5">
                {groupedAltNames.localizations.map((alt) => (
                  <li
                    key={`${alt.kind}-${alt.language}-${alt.name}`}
                    className="flex flex-wrap items-baseline gap-x-2 text-sm"
                  >
                    <span className="font-medium text-text">« {alt.name} »</span>
                    <span className="text-text-dim text-xs">
                      {KIND_LABELS[alt.kind].toLowerCase()}
                      {alt.language ? ` · ${alt.language}` : ""}
                    </span>
                    {alt.comment ? (
                      <span className="basis-full text-text-dim text-xs italic">
                        {alt.comment}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* --- Historical : section dédiée pour bien séparer la temporalité --- */}
          {groupedAltNames.historical.length > 0 ? (
            <div className="mb-4">
              <h3 className="mb-1.5 text-text-dim text-xs">Anciennement</h3>
              <ul className="space-y-1.5">
                {groupedAltNames.historical.map((alt) => (
                  <li
                    key={`${alt.kind}-${alt.language}-${alt.name}`}
                    className="flex flex-wrap items-baseline gap-x-2 text-sm"
                  >
                    <span className="font-medium text-text">« {alt.name} »</span>
                    {alt.comment ? (
                      <span className="text-text-dim text-xs italic">— {alt.comment}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* --- Others : autres noms alternatifs --- */}
          {groupedAltNames.others.length > 0 ? (
            <div>
              <h3 className="mb-1.5 text-text-dim text-xs">Autres variantes</h3>
              <ul className="space-y-1.5">
                {groupedAltNames.others.map((alt) => (
                  <li
                    key={`${alt.kind}-${alt.language}-${alt.name}`}
                    className="flex flex-wrap items-baseline gap-x-2 text-sm"
                  >
                    <span className="font-medium text-text">« {alt.name} »</span>
                    {alt.comment ? (
                      <span className="text-text-dim text-xs italic">— {alt.comment}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          </section>
          ) : null}

      {game.children && game.children.length > 0 ? (
        <section>
          <h2 className="mb-2 font-semibold text-text-muted text-xs uppercase tracking-wider">
            DLC & extensions
          </h2>
          <ul className="flex flex-wrap gap-2">
            {game.children.map((c) => (
              <li key={c.id}>
                <Link
                  to={`/games/${c.slug}`}
                  className="block rounded-lg bg-bg-elevated/60 px-3 py-2 text-sm ring-1 ring-bg-divider/40 transition-colors hover:bg-bg-elevated"
                >
                  <span className="font-medium text-text">{c.name}</span>
                  {c.category !== "MAIN_GAME" ? (
                    <span className="ml-2 text-text-dim text-xs">{c.category}</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

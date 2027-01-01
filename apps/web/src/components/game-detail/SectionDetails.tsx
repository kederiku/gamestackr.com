import type { components } from "@gamestackr/api-types";
import { gameCategoryLabel, groupAlternativeNames, KIND_LABELS } from "@gamestackr/utils";
import { useState } from "react";
import { Link } from "react-router";
import { Chip } from "../Chip";
import { GameImage } from "../GameImage";
import { RatingIcon } from "./MetaBadges";

type GameDetail = components["schemas"]["GameDetail"];
interface SectionDetailsProps {
  game: GameDetail;
}

const TAGS_COLLAPSED_LIMIT = 10;

/**
 * Section "Détails" de la fiche jeu — tags, classifications, alt names, DLC.
 *
 * WHY : contenu éditorial à fort poids visuel et lecture séquentielle
 *   (vs `GameMetaSidebar` qui rassemble les facts compacts). Les données
 *   factuelles (genres, franchise, studios) sont dans la sidebar — ici on
 *   garde la richesse éditoriale.
 * STRUCTURE :
 *   - Tags collapsible (limit 10, expand "+N autres")
 *   - Classification détaillée (rows avec image PEGI/ESRB + descriptors —
 *     uniquement si au moins 1 rating a des descriptors)
 *   - "Aussi connu sous" : alt names groupés (localisations / historical /
 *     others), acronymes exclus (ils sont dans la sidebar)
 *   - DLC & extensions : grille 2-cols cards avec cover thumb 48×64
 * DEPS :
 *   - Props : `game` (GameDetail)
 *   - `groupAlternativeNames` + `KIND_LABELS` + `gameCategoryLabel`
 *     (@gamestackr/utils)
 *   - `Chip` (composant frère)
 */
export function SectionDetails({ game }: SectionDetailsProps) {
  const [tagsExpanded, setTagsExpanded] = useState(false);

  const allTags = (game.tags ?? []).map((t) => ({ id: t.id, slug: t.slug, label: t.name }));
  const visibleTags = tagsExpanded ? allTags : allTags.slice(0, TAGS_COLLAPSED_LIMIT);
  const hiddenTagsCount = allTags.length - visibleTags.length;

  const groupedAltNames = groupAlternativeNames(game.alternative_names);
  // Les acronymes (aliases) sont désormais dans la sidebar. Cette section
  // garde la richesse éditoriale : localisations, anciens noms, autres.
  const showAltNamesSection =
    groupedAltNames.localizations.length > 0 ||
    groupedAltNames.historical.length > 0 ||
    groupedAltNames.others.length > 0;

  const ageRatings = game.age_ratings ?? [];
  const hasDescriptors = ageRatings.some((r) => r.descriptors.length > 0);

  return (
    <div className="space-y-7">
      {allTags.length > 0 ? (
        <section>
          <h3 className="mb-3 font-semibold text-base">Tags</h3>
          <div className="flex flex-wrap gap-2">
            {visibleTags.map((t) => (
              <Chip
                className="max-w-full whitespace-normal"
                key={t.id}
                label={t.label}
                to={`/tags/${t.slug}`}
              />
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

      {/* Classification détaillée (descriptors) — déplacée depuis SectionVersions.
       * Les badges simples sont dans la sidebar (vue compacte), ici on a le
       * détail éditorial avec les descriptors (violence, langage, etc.). */}
      {ageRatings.length > 0 && hasDescriptors ? (
        <section>
          <h3 className="mb-3 font-semibold text-base">Classification détaillée</h3>
          <div className="space-y-2">
            {ageRatings.map((r) => (
              <div
                key={`${r.age_rating.organization.code}-${r.age_rating.code}`}
                className="flex items-start gap-3 rounded-card bg-bg-elevated p-3"
              >
                <RatingIcon image={r.age_rating.image} className="size-10" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-semibold text-sm text-text">{r.age_rating.label}</span>
                    <span className="text-text-dim text-xs">
                      {r.age_rating.organization.code} · {r.age_rating.code}
                    </span>
                  </div>
                  {r.descriptors.length > 0 ? (
                    <p className="mt-1 text-sm text-text-muted">
                      {r.descriptors.map((d) => d.label).join(", ")}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {showAltNamesSection ? (
        <section>
          <h3 className="mb-3 font-semibold text-base">Aussi connu sous</h3>

          {groupedAltNames.localizations.length > 0 ? (
            <div className="mb-4">
              <h4 className="mb-1.5 text-text-muted text-sm">Dans d'autres langues</h4>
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
                      <span className="basis-full text-text-dim text-xs italic">{alt.comment}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {groupedAltNames.historical.length > 0 ? (
            <div className="mb-4">
              <h4 className="mb-1.5 text-text-muted text-sm">Anciennement</h4>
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

          {groupedAltNames.others.length > 0 ? (
            <div>
              <h4 className="mb-1.5 text-text-muted text-sm">Autres variantes</h4>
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
          <h3 className="mb-3 font-semibold text-base">DLC & extensions</h3>
          {/* Liste éditoriale : cover thumb 48×64 + nom + catégorie traduite.
           *  Grille 2 cols sur tablet/desktop pour densifier sans rendre les
           *  items trop étroits (les noms de DLC sont souvent longs). */}
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {game.children.map((c) => {
              const categoryLabel =
                c.category && c.category !== "MAIN_GAME" ? gameCategoryLabel(c.category) : null;
              return (
                <li key={c.id}>
                  <Link
                    to={`/games/${c.slug}`}
                    className="card-interactive flex items-center gap-3 p-2"
                  >
                    <div aria-hidden className="w-12 shrink-0">
                      <GameImage
                        slug={c.slug ?? String(c.id)}
                        name={c.name}
                        assets={c.assets}
                        fallbackTypes={["HERO", "KEY_ART", "BANNER", "ICON"]}
                        sizes="48px"
                        className="w-full"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-3 font-medium text-sm text-text">{c.name}</p>
                      {categoryLabel ? (
                        <p className="mt-0.5 text-text-dim text-xs">{categoryLabel}</p>
                      ) : null}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

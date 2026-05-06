import type { components } from "@gamestackr/api-types";
import { useState } from "react";
import { useNavigate } from "react-router";
import { ChipsSection } from "./ChipsSection";

type GameDetail = components["schemas"]["GameDetail"];

interface TabAboutProps {
  game: GameDetail;
}

const TAGS_COLLAPSED_LIMIT = 6;

/** Onglet "À propos" : taxonomie + fabricants + DLC. Tags repliés au-delà
 * de 6, dépliage en place. Studios/Éditeurs en texte simple plutôt qu'en
 * chips séparés pour économiser le scroll. */
export function TabAbout({ game }: TabAboutProps) {
  const navigate = useNavigate();
  const [tagsExpanded, setTagsExpanded] = useState(false);

  const developers = (game.companies ?? []).filter((c) => c.role === "DEVELOPER");
  const publishers = (game.companies ?? []).filter((c) => c.role === "PUBLISHER");

  const allTags = (game.tags ?? []).map((t) => ({ id: t.id, label: t.name }));
  const visibleTags = tagsExpanded ? allTags : allTags.slice(0, TAGS_COLLAPSED_LIMIT);
  const hiddenTagsCount = allTags.length - visibleTags.length;

  return (
    <div>
      <ChipsSection
        title="Genres"
        items={(game.genres ?? []).map((g) => ({ id: g.id, label: g.name }))}
        onSelect={(g) => navigate(`/browse?genre=${g.id}`)}
      />
      <ChipsSection
        title="Franchise"
        items={(game.franchises ?? []).map((f) => ({ id: f.id, label: f.name }))}
        onSelect={(f) => navigate(`/browse?franchise=${f.id}`)}
      />
      {allTags.length > 0 ? (
        <section className="mt-5">
          <h2 className="mb-2 font-semibold text-text-muted text-xs uppercase tracking-wider">
            Tags
          </h2>
          <div className="flex flex-wrap gap-2">
            {visibleTags.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => navigate(`/browse?tag=${t.id}`)}
                className="rounded-full bg-bg-chip px-3 py-1.5 font-medium text-sm text-text transition-colors hover:bg-bg-chip-active"
              >
                {t.label}
              </button>
            ))}
            {hiddenTagsCount > 0 ? (
              <button
                type="button"
                onClick={() => setTagsExpanded(true)}
                className="rounded-full bg-bg-elevated px-3 py-1.5 font-medium text-sm text-text-muted transition-colors hover:bg-bg-hover"
              >
                +{hiddenTagsCount} autres
              </button>
            ) : tagsExpanded && allTags.length > TAGS_COLLAPSED_LIMIT ? (
              <button
                type="button"
                onClick={() => setTagsExpanded(false)}
                className="rounded-full bg-bg-elevated px-3 py-1.5 font-medium text-sm text-text-muted transition-colors hover:bg-bg-hover"
              >
                Réduire
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      {developers.length > 0 || publishers.length > 0 ? (
        <section className="mt-5">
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
                    <button
                      type="button"
                      onClick={() => navigate(`/browse?company=${c.company.id}`)}
                      className="text-text hover:underline"
                    >
                      {c.company.name}
                    </button>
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
                    <button
                      type="button"
                      onClick={() => navigate(`/browse?company=${c.company.id}`)}
                      className="text-text hover:underline"
                    >
                      {c.company.name}
                    </button>
                  </span>
                ))}
              </>
            ) : null}
          </p>
        </section>
      ) : null}

      {game.children && game.children.length > 0 ? (
        <section className="mt-5">
          <h2 className="mb-2 font-semibold text-text-muted text-xs uppercase tracking-wider">
            DLC & extensions
          </h2>
          <ul className="flex flex-wrap gap-2">
            {game.children.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/games/${c.slug}`)}
                  className="rounded-lg bg-bg-elevated px-3 py-2 text-sm transition-colors hover:bg-bg-hover"
                >
                  <span className="font-medium text-text">{c.name}</span>
                  {c.category !== "MAIN_GAME" ? (
                    <span className="ml-2 text-text-dim text-xs">{c.category}</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

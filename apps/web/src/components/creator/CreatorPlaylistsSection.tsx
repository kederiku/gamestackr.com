import type { components } from "@gamestackr/api-types";
import { ArrowDownAZ, ChevronDown, Clock, Filter, X } from "lucide-react";
import { useMemo, useState } from "react";
import { PlaylistAccordion } from "@/components/PlaylistAccordion";
import { cn } from "@/lib/cn";

type Playlist = components["schemas"]["Playlist"];

type SortKey = "recent" | "alpha" | "duration";

interface CreatorPlaylistsSectionProps {
  playlists: readonly Playlist[];
  /** Liste des jeux uniques couverts par le creator, déduite par le parent
   *  (cf. creators.$slug.tsx). Sert au filtre chip "par jeu". */
  uniqueGames: ReadonlyArray<{ id: number; name: string; slug: string }>;
}

/** Seuil au-delà duquel le chip group horizontal devient illisible et est
 *  remplacé par un select dropdown. 6 = compromis : ZeratoR (15+ jeux) →
 *  select, casual creator (3-5 jeux) → chips. */
const CHIP_FILTER_MAX = 6;

/** Section "Playlists" enrichie de la fiche créateur :
 *  - Tri (Récents par défaut, A→Z, Durée descendante)
 *  - Filtre par jeu : chips si ≤ 6 jeux uniques, select dropdown sinon.
 *  - Banner "Filtré : {jeu} · N playlists" quand un filtre est actif.
 *  - Compteur visible "N playlists" qui s'adapte au filtre actif.
 *
 *  Les `PlaylistAccordion` restent dans leur variante "game" (visuel cover
 *  + nom du jeu — l'avatar du creator est inutile sur sa propre fiche). */
export function CreatorPlaylistsSection({
  playlists,
  uniqueGames,
}: CreatorPlaylistsSectionProps) {
  const [sort, setSort] = useState<SortKey>("recent");
  const [gameFilter, setGameFilter] = useState<number | null>(null);

  const activeGame = useMemo(
    () => (gameFilter !== null ? uniqueGames.find((g) => g.id === gameFilter) : null),
    [gameFilter, uniqueGames],
  );

  const filteredSorted = useMemo(() => {
    let result = [...playlists];
    if (gameFilter !== null) {
      result = result.filter((p) => p.game?.id === gameFilter);
    }
    if (sort === "alpha") {
      result.sort((a, b) => a.name.localeCompare(b.name, "fr"));
    } else if (sort === "duration") {
      // Tri par durée totale décroissante (plus longues d'abord).
      result.sort((a, b) => {
        const aDur = a.videos.reduce((s, v) => s + v.duration_seconds, 0);
        const bDur = b.videos.reduce((s, v) => s + v.duration_seconds, 0);
        return bDur - aDur;
      });
    } else {
      // "recent" : créées le plus récemment d'abord. created_at peut être
      // null/missing sur certaines fixtures de test.
      result.sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
    }
    return result;
  }, [playlists, gameFilter, sort]);

  return (
    <section>
      <header className="mb-4">
        <h2 className="font-semibold text-text text-2xl tracking-tight">
          Playlists{" "}
          <span className="ml-1 font-normal text-text-dim text-base tabular-nums">
            ({filteredSorted.length})
          </span>
        </h2>
      </header>

      {/* Toolbar : sort à gauche, filtres chips dessous (mobile : empilé). */}
      <div className="mb-4 flex flex-col gap-3">
        {/* Sort buttons — pattern toggle 3 options. */}
        <div className="flex items-center gap-1 self-start rounded-pill bg-bg-chip p-0.5">
          <SortButton current={sort} value="recent" onChange={setSort} icon={Clock}>
            Récents
          </SortButton>
          <SortButton current={sort} value="alpha" onChange={setSort} icon={ArrowDownAZ}>
            A → Z
          </SortButton>
          <SortButton current={sort} value="duration" onChange={setSort} icon={Clock}>
            Durée
          </SortButton>
        </div>

        {/* Filtre par jeu : chip group si ≤ CHIP_FILTER_MAX jeux, sinon
         *  select dropdown (évite la rangée de chips qui scrolle horizont.
         *  sur les créateurs très productifs type ZeratoR). */}
        {uniqueGames.length > 1 ? (
          uniqueGames.length <= CHIP_FILTER_MAX ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {uniqueGames.map((g) => {
                const active = gameFilter === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGameFilter(active ? null : g.id)}
                    aria-pressed={active}
                    className={cn(
                      "inline-flex h-7 items-center gap-1 rounded-pill px-2.5 font-medium text-xs transition-colors",
                      active
                        ? "bg-gradient-to-r from-accent-from to-accent-to text-white"
                        : "bg-bg-chip text-text-muted hover:bg-bg-chip-active hover:text-text",
                    )}
                  >
                    <span className="truncate max-w-[140px]">{g.name}</span>
                    {active ? (
                      <X size={11} strokeWidth={2.5} aria-hidden="true" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="relative inline-flex h-9 items-center self-start rounded-button bg-bg-chip pl-3 pr-2 transition-colors hover:bg-bg-chip-active">
              <Filter
                size={14}
                strokeWidth={2}
                aria-hidden="true"
                className="mr-2 text-text-muted"
              />
              <select
                value={gameFilter ?? ""}
                onChange={(e) => setGameFilter(e.target.value ? Number(e.target.value) : null)}
                aria-label="Filtrer par jeu"
                className="cursor-pointer appearance-none bg-transparent pr-6 font-medium text-sm text-text outline-none"
              >
                <option value="">Tous les jeux ({uniqueGames.length})</option>
                {uniqueGames.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                strokeWidth={2}
                aria-hidden="true"
                className="pointer-events-none absolute right-2 text-text-muted"
              />
            </div>
          )
        ) : null}
      </div>

      {/* Banner "Filtré actif" : plus explicite qu'un chip allumé seul,
       *  surtout en mode select où le filtre est moins visible. */}
      {activeGame ? (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-button border border-accent-to/30 bg-accent-to/5 px-3 py-2">
          <p className="min-w-0 text-sm text-text">
            <span className="text-text-dim">Filtré :</span>{" "}
            <span className="font-medium">{activeGame.name}</span>{" "}
            <span className="text-text-dim tabular-nums">
              · {filteredSorted.length} playlist{filteredSorted.length > 1 ? "s" : ""}
            </span>
          </p>
          <button
            type="button"
            onClick={() => setGameFilter(null)}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-pill px-2 font-medium text-text-muted text-xs transition-colors hover:bg-bg-chip-active hover:text-text"
            aria-label="Retirer le filtre"
          >
            <X size={12} strokeWidth={2.5} aria-hidden="true" />
            Tout afficher
          </button>
        </div>
      ) : null}

      {filteredSorted.length === 0 ? (
        <p className="text-sm text-text-muted">
          Aucune playlist ne correspond aux filtres.
        </p>
      ) : (
        <div className="space-y-3">
          {filteredSorted.map((playlist) => (
            <PlaylistAccordion key={playlist.id} playlist={playlist} variant="game" />
          ))}
        </div>
      )}
    </section>
  );
}

interface SortButtonProps {
  current: SortKey;
  value: SortKey;
  onChange: (v: SortKey) => void;
  icon: typeof Clock;
  children: React.ReactNode;
}

function SortButton({ current, value, onChange, icon: Icon, children }: SortButtonProps) {
  const active = current === value;
  return (
    <button
      type="button"
      onClick={() => onChange(value)}
      aria-pressed={active}
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-pill px-2.5 font-medium text-xs transition-colors",
        active ? "bg-bg-elevated text-text shadow-sm" : "text-text-muted hover:text-text",
      )}
    >
      <Icon size={12} strokeWidth={2} aria-hidden="true" />
      {children}
    </button>
  );
}

import type { components } from "@gamestackr/api-types";
import { Compass, Disc3, Film, LayoutGrid } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";
import { FavoriteButton } from "@/components/FavoriteButton";
import type { FavoriteEntry } from "@/favorites/useFavorites";

type GameDetail = components["schemas"]["GameDetail"];

interface HeroPrimaryCTAProps {
  game: GameDetail;
}

/** L’action prioritaire dépend du contenu de la fiche. Le favori reste toujours accessible. */
export function HeroPrimaryCTA({ game }: HeroPrimaryCTAProps) {
  const navigate = useNavigate();
  const [, setSearchParams] = useSearchParams();

  const primary = pickPrimaryCta(game);
  const secondary = primary ? pickSecondaryCta(game, primary) : null;
  const favoriteEntry = toFavoriteEntry(game);

  // Pas de CTA primaire (fiche minimale) : la rangée ne porte que le favori.
  if (!primary) {
    return (
      <div className="mt-5">
        <FavoriteButton entry={favoriteEntry} variant="icon" />
      </div>
    );
  }

  const triggerAction = (action: CtaAction) => {
    if (action.type === "scroll-to-section") {
      const sectionId = action.sectionId;
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", sectionId);
          return next;
        },
        // On va smooth-scroll manuellement via scrollIntoView() ci-dessous :
        // ScrollRestoration ne doit pas remettre à 0 en parallèle.
        { replace: false, preventScrollReset: true },
      );
      // Le défilement natif suit la préférence de mouvement définie dans globals.css.
      // setTimeout 0 pour laisser React commit l'update searchParams avant le
      // scroll (évite des interférences entre re-render et scrollIntoView).
      setTimeout(() => {
        document
          .getElementById(`section-${sectionId}`)
          ?.scrollIntoView({ behavior: "auto", block: "start" });
      }, 0);
    } else {
      navigate(action.to);
    }
  };

  const PrimaryIcon = primary.icon;
  const SecondaryIcon = secondary?.icon;

  return (
    <div className="@container mt-5 flex flex-wrap items-center gap-2 sm:gap-3">
      <button
        type="button"
        onClick={() => triggerAction(primary.action)}
        aria-label={primary.label}
        className="action-primary max-w-full px-3 @max-[260px]:px-2 sm:min-h-12 sm:px-5"
      >
        <PrimaryIcon size={18} aria-hidden className="max-[430px]:hidden" />
        {primary.shortLabel ? (
          <>
            <span className="@min-[300px]:hidden">{primary.shortLabel}</span>
            <span className="hidden @min-[300px]:inline">{primary.label}</span>
          </>
        ) : (
          <span>{primary.label}</span>
        )}
      </button>
      <FavoriteButton entry={favoriteEntry} variant="icon" className="sm:size-12" />
      {secondary && SecondaryIcon ? (
        <button
          type="button"
          onClick={() => triggerAction(secondary.action)}
          aria-label={secondary.label}
          className="action-secondary max-w-full px-2.5 @max-[260px]:px-2 sm:min-h-12 sm:px-5"
        >
          <SecondaryIcon size={18} aria-hidden className="max-[480px]:hidden" />
          <span className="sm:hidden">Franchise</span>
          <span className="hidden sm:inline">{secondary.label}</span>
        </button>
      ) : null}
    </div>
  );
}

type CtaAction =
  | { type: "scroll-to-section"; sectionId: "playlists" | "games" | "versions" }
  | { type: "navigate"; to: string };

interface CtaConfig {
  label: string;
  shortLabel?: string;
  icon: typeof Film;
  action: CtaAction;
}

function pickPrimaryCta(game: GameDetail): CtaConfig | null {
  const playlistsCount = game.playlists_count ?? 0;
  const includedCount = game.included_games?.length ?? 0;
  const releasesCount = game.releases?.length ?? 0;
  const primaryFranchise = game.franchises?.[0];

  // COLLECTION : focus sur les jeux inclus si non-vide. Ne pas privilégier
  // les playlists même si présentes — pour une compilation, l'utilisateur
  // explore d'abord le contenu de la compilation.
  if (game.category === "COLLECTION" && includedCount > 0) {
    return {
      label: includedCount === 1 ? "Voir le jeu inclus" : `Explorer les ${includedCount} jeux`,
      shortLabel: includedCount === 1 ? "Jeu inclus" : `${includedCount} jeux`,
      icon: LayoutGrid,
      action: { type: "scroll-to-section", sectionId: "games" },
    };
  }

  // Let's Play : valeur principale du produit pour MAIN_GAME / REMAKE.
  // (Les "playlists" du data model sont des Let's Play de creators YouTube —
  // on adopte ici le wording produit.)
  if (playlistsCount > 0) {
    return {
      label: playlistsCount === 1 ? "Voir le Let's Play" : "Voir les Let's Play",
      shortLabel: "Let's Play",
      icon: Film,
      action: { type: "scroll-to-section", sectionId: "playlists" },
    };
  }

  // Fallback éditorial : pas de playlists mais une franchise → on pousse
  // l'exploration vers la page hub franchise (souvent intéressante).
  if (primaryFranchise) {
    return {
      label: "Découvrir la franchise",
      icon: Compass,
      action: { type: "navigate", to: `/franchises/${primaryFranchise.slug}` },
    };
  }

  // Dernier fallback : on a au moins des releases, on pousse vers Versions.
  if (releasesCount > 0) {
    return {
      label: releasesCount === 1 ? "Voir la version" : "Voir les versions",
      icon: Disc3,
      action: { type: "scroll-to-section", sectionId: "versions" },
    };
  }

  return null;
}

/**
 * Snapshot `FavoriteEntry` depuis le `GameDetail` de la fiche.
 *
 * Le serializer liste (`Game`) expose `platforms: string[]` et
 * `primary_age_rating` que le détail n'a pas : on dérive les plateformes des
 * releases (mêmes noms) et on laisse l'age rating à null — la card favoris
 * ne rend que slug/name/assets/year/category, le snapshot reste honnête pour
 * un éventuel usage futur des plateformes.
 */
function toFavoriteEntry(game: GameDetail): FavoriteEntry {
  const platforms = [
    ...new Set((game.releases ?? []).map((release) => release.platform?.name).filter(Boolean)),
  ] as string[];
  return {
    type: "game",
    targetId: game.id,
    addedAt: "",
    serverId: null,
    game: {
      id: game.id,
      name: game.name,
      slug: game.slug,
      category: game.category,
      status: game.status,
      first_release_year: game.first_release_year,
      genres: game.genres,
      assets: game.assets,
      platforms,
      primary_age_rating: null,
      created_at: game.created_at,
      updated_at: game.updated_at,
    },
    video: null,
  };
}

function pickSecondaryCta(game: GameDetail, primary: CtaConfig): CtaConfig | null {
  const primaryFranchise = game.franchises?.[0];
  if (!primaryFranchise) return null;
  // Si le primaire pointe déjà vers la franchise, pas de secondaire (éviter
  // 2 boutons qui font la même chose).
  if (
    primary.action.type === "navigate" &&
    primary.action.to === `/franchises/${primaryFranchise.slug}`
  ) {
    return null;
  }
  return {
    label: "Découvrir la franchise",
    icon: Compass,
    action: { type: "navigate", to: `/franchises/${primaryFranchise.slug}` },
  };
}

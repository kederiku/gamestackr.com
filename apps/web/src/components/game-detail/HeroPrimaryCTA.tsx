import type { components } from "@gamestackr/api-types";
import { Compass, Disc3, Film, LayoutGrid } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";
import { FavoriteButton } from "@/components/FavoriteButton";
import type { FavoriteEntry } from "@/favorites/useFavorites";

type GameDetail = components["schemas"]["GameDetail"];

interface HeroPrimaryCTAProps {
  game: GameDetail;
}

/**
 * Rangée d'actions du hero — CTA primaire dynamique + ghost secondaire +
 * bouton favori (même bouton icon-only que le hero de la home).
 *
 * WHY : adapte le CTA au type de fiche pour pousser la valeur principale :
 *   COLLECTION → "Explorer les N jeux", sinon Let's Play présent → "Voir
 *   les Let's Play", sinon franchise → "Découvrir la franchise", sinon
 *   versions. Ghost secondaire "Découvrir la franchise" si franchise existe
 *   ET primaire ne pointe pas déjà dessus. Le bouton favori est TOUJOURS
 *   rendu, même sans CTA primaire (fiche sans playlists/franchise/versions) —
 *   sauvegarder un jeu ne dépend pas de son contenu.
 * STRUCTURE :
 *   - `pickPrimaryCta()` : règles de priorité
 *   - `pickSecondaryCta()` : franchise si non-duplicate
 *   - `toFavoriteEntry()` : snapshot FavoriteEntry depuis le GameDetail
 *     (GameDetail n'expose pas `platforms`/`primary_age_rating` du serializer
 *     liste — platforms dérivées des releases, age rating à null : la card
 *     favoris ne rend ni l'un ni l'autre)
 *   - Actions : "scroll-to-section" (URL sync `?tab=` + smooth scroll) ou
 *     "navigate" (out-page vers franchise hub)
 *   - subLabel discret sous le CTA pour contextualiser ("par des creators
 *     YouTube" sous "Voir les Let's Play")
 * DEPS : `useNavigate`, `useSearchParams`, `FavoriteButton` (useFavorites —
 *   localStorage anonyme / API connecté), types `GameDetail`.
 */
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
      // setTimeout 0 pour laisser React commit l'update searchParams avant le
      // scroll (évite des interférences entre re-render et scrollIntoView).
      setTimeout(() => {
        document
          .getElementById(`section-${sectionId}`)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 0);
    } else {
      navigate(action.to);
    }
  };

  const PrimaryIcon = primary.icon;
  const SecondaryIcon = secondary?.icon;

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => triggerAction(primary.action)}
          className="inline-flex h-12 items-center gap-2 rounded-button bg-gradient-to-r from-accent-from to-accent-to px-6 font-medium text-white shadow-md transition-all hover:brightness-110 active:scale-[0.98]"
        >
          <PrimaryIcon size={18} strokeWidth={2.25} aria-hidden="true" />
          <span>{primary.label}</span>
        </button>
        {secondary && SecondaryIcon ? (
          <button
            type="button"
            onClick={() => triggerAction(secondary.action)}
            className="inline-flex h-12 items-center gap-2 rounded-button border border-bg-divider bg-transparent px-5 font-medium text-text transition-colors hover:border-text-dim hover:bg-bg-elevated/60 active:scale-[0.98]"
          >
            <SecondaryIcon size={18} strokeWidth={2} aria-hidden="true" />
            <span>{secondary.label}</span>
          </button>
        ) : null}
        {/* Bouton favori icon-only — même bouton que le hero de la home
         *  (anonyme via localStorage, migré au login). size-12 : aligné sur la
         *  hauteur h-12 des CTA de cette rangée (le variant icon fait size-11
         *  par défaut). */}
        <FavoriteButton entry={favoriteEntry} variant="icon" className="size-12" />
      </div>
      {primary.subLabel ? <p className="mt-1.5 text-text-dim text-xs">{primary.subLabel}</p> : null}
    </div>
  );
}

type CtaAction =
  | { type: "scroll-to-section"; sectionId: "playlists" | "games" | "versions" }
  | { type: "navigate"; to: string };

interface CtaConfig {
  label: string;
  subLabel?: string;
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
      label: `Explorer les ${includedCount} jeux`,
      icon: LayoutGrid,
      action: { type: "scroll-to-section", sectionId: "games" },
    };
  }

  // Let's Play : valeur principale du produit pour MAIN_GAME / REMAKE.
  // (Les "playlists" du data model sont des Let's Play de creators YouTube —
  // on adopte ici le wording produit.)
  if (playlistsCount > 0) {
    return {
      label: "Voir les Let's Play",
      subLabel: "par des creators YouTube",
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
      label: "Voir les versions",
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

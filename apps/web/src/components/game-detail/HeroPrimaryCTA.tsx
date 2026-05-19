import type { components } from "@gamestackr/api-types";
import { Compass, Disc3, Film, LayoutGrid } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";

type GameDetail = components["schemas"]["GameDetail"];

interface HeroPrimaryCTAProps {
  game: GameDetail;
}

/** Bloc CTA du hero : 1 bouton primaire gradient violet/bleu + éventuellement
 * un bouton ghost secondaire à côté.
 *
 * Primaire : dynamique selon la valeur produit de la fiche.
 *   1. COLLECTION → "Explorer les N jeux"
 *   2. Let's Play présentes → "Voir les Let's Play" (valeur principale du produit)
 *   3. Pas de Let's Play, franchise existe → "Découvrir la franchise"
 *   4. Pas de franchise, releases existent → "Voir les versions"
 *   (Si rien → pas de CTA, la fiche reste navigable via la section nav.)
 *
 * Secondaire (ghost) : "Découvrir la franchise" si une franchise existe ET
 * que le primaire ne pointe pas déjà dessus. Permet de garder une porte
 * d'exploration éditoriale ouverte même quand le primaire est sur Let's Play.
 *
 * Actions :
 * - "in-page" (playlists/games/versions) : sync URL `?tab=<id>` + smooth-scroll
 *   vers l'ancre, la nav scroll-spy reprend la main ensuite.
 * - "out-page" (franchise) : navigate vers la page hub `/franchises/<slug>`.
 */
export function HeroPrimaryCTA({ game }: HeroPrimaryCTAProps) {
  const navigate = useNavigate();
  const [, setSearchParams] = useSearchParams();

  const primary = pickPrimaryCta(game);
  const secondary = primary ? pickSecondaryCta(game, primary) : null;

  if (!primary) return null;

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
      </div>
      {primary.subLabel ? (
        <p className="mt-1.5 text-text-dim text-xs">{primary.subLabel}</p>
      ) : null}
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

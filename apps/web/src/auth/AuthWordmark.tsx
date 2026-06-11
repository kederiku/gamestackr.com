import { Gamepad2 } from "lucide-react";
import { Link } from "react-router";
import { ICON_SIZE } from "@/lib/icons";

interface AuthWordmarkProps {
  /** Affiche la tagline sous le wordmark (true sur login + register uniquement). */
  showTagline?: boolean;
}

/**
 * Wordmark Gamestackr pour les pages auth — icône Gamepad2 avec dégradé
 * signature + texte "Gamestackr" en Geist bold. Cliquable vers l'accueil.
 *
 * WHY : établit l'identité brand en haut des pages auth (hors Header du site)
 *   en reproduisant fidèlement le traitement logo du Header (gradient ring +
 *   icône accent-to + texte Game/Stackr gradient). Légèrement plus grand
 *   que le Header pour marquer le caractère full-screen de ces pages.
 * TAGLINE : affichée uniquement sur login + register (pas sur les pages
 *   utilitaires verify/reset) — brief produit validé.
 * A11Y : le Link a un aria-label explicite, le span gradient est aria-hidden
 *   (le nom accessible vient du texte visible "GameStackr").
 */
export function AuthWordmark({ showTagline = false }: AuthWordmarkProps) {
  return (
    <div className="mb-8 flex flex-col items-center gap-3">
      <Link
        to="/"
        aria-label="Gamestackr — retour à l'accueil"
        className="group flex items-center gap-2.5 transition-opacity hover:opacity-90"
      >
        {/* Container icône — même recette que Header.tsx */}
        <span className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-accent-from/20 to-accent-to/20 ring-1 ring-accent-to/30">
          <Gamepad2 size={ICON_SIZE.xl} className="text-accent-to" strokeWidth={2.4} />
        </span>
        {/* Texte brand "Game" + "Stackr" gradient */}
        <span className="font-bold text-2xl tracking-tight">
          <span className="text-text">Game</span>
          <span
            aria-hidden="true"
            className="bg-gradient-to-r from-accent-from to-accent-to bg-clip-text text-transparent"
          >
            Stackr
          </span>
        </span>
      </Link>

      {showTagline ? (
        <p className="text-center text-sm text-text-dim">
          Tes jeux, tes créateurs, tes let&apos;s plays.
        </p>
      ) : null}
    </div>
  );
}

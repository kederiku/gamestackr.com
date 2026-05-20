import { Gamepad2 } from "lucide-react";
import { Link } from "react-router";

const NAV_LINKS = [
  { to: "/", label: "Accueil" },
  { to: "/browse", label: "Catalogue" },
] as const;

// Index taxonomies — donnent aux bots un point d'entrée vers tous les hubs
// (`/genres`, `/franchises`, `/tags`, `/studios`, `/platforms`). Footer
// présent sur toutes les pages → maillage interne dense.
const TAXONOMY_INDEX_LINKS = [
  { to: "/genres", label: "Genres" },
  { to: "/franchises", label: "Franchises" },
  { to: "/tags", label: "Tags" },
  { to: "/studios", label: "Studios" },
  { to: "/platforms", label: "Plateformes" },
  { to: "/age-ratings", label: "Classifications" },
] as const;

/**
 * Footer global du site — rendu par `AppLayout` sur toutes les routes.
 *
 * WHY : double objectif :
 *   1. **Maillage SEO interne dense** : liens vers les 6 index taxonomies
 *      (`/genres`, `/franchises`, `/tags`, `/studios`, `/platforms`,
 *      `/age-ratings`) + nav principale. Présent sur CHAQUE page → les
 *      bots suivent ces liens depuis n'importe quelle URL et découvrent
 *      tout le maillage interne. Effet sitemap.xml gratuit et toujours
 *      à jour (vs sitemap statique qu'il faudrait régénérer).
 *   2. **Signature brand** : copyright + wordmark stylé "fait avec
 *      [passion gradient] pour les joueurs" — ton produit.
 * STRUCTURE :
 *   - Liseré gradient top subtil (signal "fin de page" sans dominer)
 *   - Grille lg:grid-cols-12 :
 *     - lg:col-span-5 : logo + nom Gamestackr (gradient sur "Stackr") +
 *       baseline en text-muted
 *     - lg:col-span-3 : nav "Navigation" (depuis const `NAV_LINKS`)
 *     - lg:col-span-4 : nav "Catégories" (depuis const `TAXONOMY_INDEX_LINKS`)
 *   - Bottom bar : copyright `© ${currentYear}` + signature gradient
 *   - Sous-composant interne `FooterLink` : hover underline gradient
 *     accent (animation discrète qu'on n'utilise nulle part ailleurs)
 * DEPS : `Link` react-router, constantes statiques en haut du fichier.
 */
export function Footer() {
  return (
    <footer className="mt-20 border-bg-divider/40 border-t bg-gradient-to-b from-bg to-bg-elevated/40">
      {/* Liseré gradient subtil en top → signal "fin de page" tout en
       *  raccord avec la palette accent du DS. */}
      <div
        aria-hidden="true"
        className="h-px bg-gradient-to-r from-transparent via-accent-to/30 to-transparent"
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-12">
          {/* Brand — 4 cols sur lg pour respirer */}
          <div className="lg:col-span-5">
            <Link
              to="/"
              className="group/logo inline-flex items-center gap-2 transition-opacity hover:opacity-90"
            >
              {/* Icône dans container gradient — pattern identique à la
               *  navbar pour cohérence brand. */}
              <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-accent-from/20 to-accent-to/20 ring-1 ring-accent-to/30">
                <Gamepad2 size={18} className="text-accent-to" strokeWidth={2.4} />
              </span>
              <span className="font-bold text-lg tracking-tight">
                <span className="text-text">Game</span>
                <span className="bg-gradient-to-r from-accent-from to-accent-to bg-clip-text text-transparent">
                  Stackr
                </span>
              </span>
            </Link>
            <p className="mt-3 max-w-sm text-sm text-text-muted leading-relaxed">
              Trouve et regarde les Let's Play de tes jeux préférés, en quelques
              clics. Le catalogue + les playlists des creators, réunis.
            </p>
          </div>

          {/* Navigation principale — 3 cols sur lg */}
          <nav aria-label="Navigation pied de page" className="lg:col-span-3">
            <h2 className="mb-4 font-semibold text-[11px] text-text uppercase tracking-[0.14em]">
              Navigation
            </h2>
            <ul className="space-y-2.5">
              {NAV_LINKS.map((link) => (
                <li key={link.to}>
                  <FooterLink to={link.to}>{link.label}</FooterLink>
                </li>
              ))}
            </ul>
          </nav>

          {/* Index taxonomies — 4 cols sur lg, 2 sous-cols pour densifier */}
          <nav aria-label="Explorer les catégories" className="lg:col-span-4">
            <h2 className="mb-4 font-semibold text-[11px] text-text uppercase tracking-[0.14em]">
              Catégories
            </h2>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              {TAXONOMY_INDEX_LINKS.map((link) => (
                <li key={link.to}>
                  <FooterLink to={link.to}>{link.label}</FooterLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* Bottom bar — separator subtle + copyright + mini wordmark. */}
        <div className="mt-12 flex flex-col items-start gap-3 border-bg-divider/30 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-text-dim text-xs">
            © {new Date().getFullYear()} GameStackr. Tous droits réservés.
          </p>
          <p className="text-text-dim text-xs">
            Fait avec{" "}
            <span className="bg-gradient-to-r from-accent-from to-accent-to bg-clip-text font-medium text-transparent">
              passion
            </span>{" "}
            pour les joueurs.
          </p>
        </div>
      </div>
    </footer>
  );
}

/** Lien footer avec hover subtle : decoration underline gradient au
 *  hover plutôt qu'un simple changement de couleur (plus polish). */
function FooterLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-block text-sm text-text-muted underline decoration-transparent underline-offset-4 transition-all hover:text-text hover:decoration-accent-to/60"
    >
      {children}
    </Link>
  );
}

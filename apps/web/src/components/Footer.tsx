import { CONTACT_PATH, LEGAL_PATHS } from "@gamestackr/constants";
import { Gamepad2 } from "lucide-react";
import { Link } from "react-router";
import { ICON_SIZE } from "@/lib/icons";

const NAV_LINKS = [
  { to: "/", label: "Accueil" },
  { to: "/browse", label: "Catalogue" },
  { to: "/studios", label: "Studios" },
  { to: "/franchises", label: "Franchises" },
  // Contact — URL centralisée dans @gamestackr/constants (même pattern que
  // LEGAL_PATHS) pour rester synchro avec le router et le mobile.
  { to: CONTACT_PATH, label: "Contact" },
] as const;

// Index taxonomies — donnent aux bots un point d'entrée vers tous les hubs
// (`/genres`, `/franchises`, `/tags`, `/studios`, `/platforms`). Footer
// présent sur toutes les pages → maillage interne dense.
const TAXONOMY_INDEX_LINKS = [
  { to: "/genres", label: "Genres" },
  { to: "/tags", label: "Tags" },
  { to: "/platforms", label: "Plateformes" },
  { to: "/age-ratings", label: "Classifications" },
] as const;

// "Légal" — pages RGPD / LCEN. URLs centralisées dans @gamestackr/constants
// (LEGAL_PATHS) pour rester synchro avec le router et le mobile.
const LEGAL_LINKS = [
  { to: LEGAL_PATHS.privacy, label: "Confidentialité" },
  { to: LEGAL_PATHS.legalNotice, label: "Mentions légales" },
  { to: LEGAL_PATHS.terms, label: "CGU" },
  { to: LEGAL_PATHS.cookies, label: "Cookies" },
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
 *   - Grille 4 colonnes (1.4fr 1fr 1fr 1fr en desktop, single col mobile) :
 *     - col 1 : logo Gamestackr + tagline brand
 *     - col 2 : "Navigation" — pages principales
 *     - col 3 : "Catégories" — index taxonomies (SEO maillage interne)
 *     - col 4 : "À propos" — équipe, contact, politique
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
      <div className="mx-auto max-w-[1680px] px-4 py-14 sm:px-6 lg:px-8">
        {/* Layout 4 colonnes du design : 1.4fr | 1fr | 1fr | 1fr. La brand
         *  prend ~35% pour respirer (logo + tagline 2 lignes), les 3 nav
         *  cols se partagent le reste à parts égales. */}
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-12">
          {/* Brand col */}
          <div>
            <Link
              to="/"
              className="group/logo inline-flex items-center gap-2 transition-opacity hover:opacity-90"
            >
              {/* Icône dans container gradient — pattern identique à la
               *  navbar pour cohérence brand. */}
              <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-accent-from/20 to-accent-to/20 ring-1 ring-accent-to/30">
                <Gamepad2 size={ICON_SIZE.lg} className="text-accent-to" strokeWidth={2.4} />
              </span>
              <span className="font-bold text-lg tracking-tight">
                <span className="text-text">Game</span>
                <span className="bg-gradient-to-r from-accent-from to-accent-to bg-clip-text text-transparent">
                  Stackr
                </span>
              </span>
            </Link>
            <p className="mt-3.5 max-w-[340px] text-[13px] text-text-muted leading-relaxed">
              Trouve et regarde les Let's Play de tes jeux préférés. Le catalogue + les playlists
              des creators, réunis.
            </p>
          </div>

          {/* Navigation principale */}
          <nav aria-label="Navigation pied de page">
            <FooterColTitle>Navigation</FooterColTitle>
            <ul className="space-y-1">
              {NAV_LINKS.map((link) => (
                <li key={link.to}>
                  <FooterLink to={link.to}>{link.label}</FooterLink>
                </li>
              ))}
            </ul>
          </nav>

          {/* Index taxonomies — SEO maillage interne (genres, tags, plateformes,
           *  classifications). Studios + Franchises promus dans la nav
           *  principale ci-dessus → pas dupliqués ici. */}
          <nav aria-label="Explorer les catégories">
            <FooterColTitle>Catégories</FooterColTitle>
            <ul className="space-y-1">
              {TAXONOMY_INDEX_LINKS.map((link) => (
                <li key={link.to}>
                  <FooterLink to={link.to}>{link.label}</FooterLink>
                </li>
              ))}
            </ul>
          </nav>

          {/* Légal — pages RGPD / LCEN (routes réelles, indexables). */}
          <nav aria-label="Pages légales">
            <FooterColTitle>Légal</FooterColTitle>
            <ul className="space-y-1">
              {LEGAL_LINKS.map((link) => (
                <li key={link.to}>
                  <FooterLink to={link.to}>{link.label}</FooterLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* Bottom bar — separator subtle + copyright + mini wordmark. */}
        <div className="mt-12 flex flex-col items-start gap-3 border-bg-divider/30 border-t pt-5 font-mono text-[11px] text-text-dim sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} GameStackr. Tous droits réservés.</p>
          <p>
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

/** Titre de colonne footer — mono uppercase tracking-wider, gris dim.
 *  Centralisé pour éviter la duplication des 4 col-titles. */
function FooterColTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-4 font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]">
      {children}
    </h2>
  );
}

/** Lien footer — texte muted → text au hover. Padding vertical 6px pour
 *  élargir le hit-target et matcher le `padding: 6px 0` du design (le
 *  rythme vertical entre liens devient ~32px = font 14 × 1.5 + 8px). */
function FooterLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="block py-1.5 text-sm text-text-muted transition-colors hover:text-text"
    >
      {children}
    </Link>
  );
}

import { Gamepad2 } from "lucide-react";
import { Link } from "react-router";

const NAV_LINKS = [
  { to: "/", label: "Accueil" },
  { to: "/browse", label: "Explorer" },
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

export function Footer() {
  return (
    <footer className="mt-16 border-bg-divider/60 border-t bg-bg-elevated/30">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {/* Brand */}
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-2 font-bold text-base text-text transition-opacity hover:opacity-80"
            >
              <Gamepad2 size={18} strokeWidth={2} className="text-accent-to" />
              Gamestackr
            </Link>
            <p className="mt-2 text-sm text-text-muted">
              Trouvez et regardez les let's play de vos jeux préférés, en quelques clics.
            </p>
          </div>

          {/* Navigation principale */}
          <nav aria-label="Navigation pied de page">
            <h2 className="mb-3 font-semibold text-text-muted text-xs uppercase tracking-wider">
              Navigation
            </h2>
            <ul className="space-y-2">
              {NAV_LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="text-sm text-text-muted transition-colors hover:text-text"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Index taxonomies — pages-mères qui listent toutes les entrées. */}
          <nav aria-label="Explorer les catégories">
            <h2 className="mb-3 font-semibold text-text-muted text-xs uppercase tracking-wider">
              Catégories
            </h2>
            <ul className="space-y-2">
              {TAXONOMY_INDEX_LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="text-sm text-text-muted transition-colors hover:text-text"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* Bottom bar */}
        <div className="mt-8 border-bg-divider/40 border-t pt-6">
          <p className="text-text-dim text-xs">
            © {new Date().getFullYear()} Gamestackr. Tous droits réservés.
          </p>
        </div>
      </div>
    </footer>
  );
}

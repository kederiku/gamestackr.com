import { Gamepad2 } from "lucide-react";
import { Link } from "react-router";

const NAV_LINKS = [
  { to: "/", label: "Accueil" },
  { to: "/browse", label: "Explorer" },
] as const;

export function Footer() {
  return (
    <footer className="mt-16 border-bg-divider/60 border-t bg-bg-elevated/30">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          {/* Brand */}
          <div className="max-w-md">
            <Link
              to="/"
              className="inline-flex items-center gap-2 font-bold text-base text-text transition-opacity hover:opacity-80"
            >
              <Gamepad2 size={18} strokeWidth={2} className="text-accent-to" />
              Gamestackr
            </Link>
            <p className="mt-2 text-sm text-text-muted">
              Catalogue de jeux et de streamers — explorez par genre, plateforme, studio ou année.
            </p>
          </div>

          {/* Navigation */}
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

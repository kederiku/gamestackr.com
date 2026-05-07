import type { Platform } from "@gamestackr/api-client";
import { Gamepad2 } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import { usePlatforms } from "@/api/queries";

const NAV_LINKS = [
  { to: "/", label: "Accueil" },
  { to: "/browse", label: "Explorer" },
] as const;

// Index taxonomies — donnent aux bots un point d'entrée vers tous les hubs
// (`/genres`, `/franchises`, `/tags`, `/studios`). Footer présent sur toutes
// les pages → maillage interne dense.
const TAXONOMY_INDEX_LINKS = [
  { to: "/genres", label: "Genres" },
  { to: "/franchises", label: "Franchises" },
  { to: "/tags", label: "Tags" },
  { to: "/studios", label: "Studios" },
] as const;

export function Footer() {
  const { data: platforms } = usePlatforms();

  // Console la plus récente par constructeur (PS5, Xbox Series X|S, Switch…).
  // Permet d'offrir un raccourci direct vers les jeux des consoles courantes
  // depuis n'importe quelle page. Aucune lib externe : on regroupe par
  // manufacturer.id, on garde celle au release_year le plus haut.
  const latestPerManufacturer = useMemo<Platform[]>(() => {
    if (!platforms) return [];
    const buckets = new Map<number, Platform>();
    for (const p of platforms) {
      if (!p.manufacturer || p.release_year == null) continue;
      const existing = buckets.get(p.manufacturer.id);
      if (!existing || (existing.release_year ?? 0) < p.release_year) {
        buckets.set(p.manufacturer.id, p);
      }
    }
    return Array.from(buckets.values()).sort((a, b) =>
      (a.manufacturer?.name ?? "").localeCompare(b.manufacturer?.name ?? ""),
    );
  }, [platforms]);

  return (
    <footer className="mt-16 border-bg-divider/60 border-t bg-bg-elevated/30">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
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

          {/* Consoles courantes — raccourcis cross-page vers les pages hub
              `/platforms/<slug>` (canoniques SEO, indexables séparément). */}
          {latestPerManufacturer.length > 0 ? (
            <nav aria-label="Explorer par console">
              <h2 className="mb-3 font-semibold text-text-muted text-xs uppercase tracking-wider">
                Explorer par console
              </h2>
              <ul className="space-y-2">
                {latestPerManufacturer.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/platforms/${p.slug}`}
                      className="text-sm text-text-muted transition-colors hover:text-text"
                    >
                      {p.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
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

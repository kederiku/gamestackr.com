import { Bookmark, Gamepad2, LogOut, Menu, User as UserIcon, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { api } from "@/api/queries";
import { cn } from "@/lib/cn";
import { ICON_SIZE } from "@/lib/icons";
import { notify } from "@/lib/toast";
import { Avatar } from "./Avatar";
import { GlobalSearch } from "./GlobalSearch";
import { Skeleton } from "./Skeleton";

const NAV_LINKS = [
  { to: "/", label: "Accueil", end: true },
  { to: "/browse", label: "Catalogue" },
  // Studios + Franchises promus dans la nav top : les hubs taxonomiques
  // sont des entrées d'exploration de premier niveau dans le design, pas
  // juste des liens noyés dans le footer. Cohérent avec l'eyebrow
  // "Du studio · CD Projekt Red" qu'on met en avant dans le hero.
  { to: "/studios", label: "Studios" },
  { to: "/franchises", label: "Franchises" },
];

/**
 * Header global du site — sticky top, présent sur toutes les routes (sauf /login).
 *
 * WHY : navigation principale + recherche globale + auth (avatar dropdown ou
 *   CTA "Se connecter"). Sticky avec backdrop-blur pour rester visible au
 *   scroll sans dominer le contenu (glassmorphism subtil).
 * STRUCTURE :
 *   - Logo (gauche)
 *   - NavLinks principaux (Accueil, Catalogue)
 *   - `GlobalSearch` (centre, push à droite via ml-auto)
 *   - Right : avatar dropdown (si user) OU CTA "Se connecter" (si anonyme)
 *   - Mobile burger + sheet (md:hidden)
 * DEPS :
 *   - `api.useMe()` + `api.useLogout()` (TanStack Query)
 *   - `useNavigate` + `useLocation` (react-router)
 *   - Sous-composants : `Avatar`, `GlobalSearch`, `Skeleton`
 */
export function Header() {
  const { data: user, isLoading: isUserLoading } = api.useMe();
  const logout = api.useLogout();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  // Élément focused au moment de l'ouverture du dropdown (typiquement le
  // bouton avatar). Restauré au close pour respecter WCAG 2.4.3 — sinon
  // l'utilisateur clavier perd sa position et doit reTabber depuis le top.
  const dropdownTriggerRef = useRef<HTMLElement | null>(null);

  const loginHref = `/login?next=${encodeURIComponent(`${location.pathname}${location.search}`)}`;

  // Close dropdown on outside click + Escape, gère focus return.
  useEffect(() => {
    if (!dropdownOpen) {
      dropdownTriggerRef.current = null;
      return;
    }
    // Capture le déclencheur au moment de l'ouverture.
    dropdownTriggerRef.current = document.activeElement as HTMLElement | null;

    const onClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDropdownOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
      // Restaure le focus au déclencheur après fermeture (cleanup =
      // dropdown a été fermé, donc on remet le focus là d'où ça venait).
      dropdownTriggerRef.current?.focus();
    };
  }, [dropdownOpen]);

  const handleLogout = async () => {
    await logout.mutateAsync();
    setDropdownOpen(false);
    notify.success("Déconnecté");
    // Mode anonyme : on reste sur place plutôt que de forcer /login.
    // Si l'utilisateur était sur /profile (auth-only), ProtectedRoute
    // le redirigera de lui-même.
    navigate("/", { replace: true });
  };

  return (
    <header className="sticky top-0 z-50 border-white/5 border-b bg-bg-glass backdrop-blur-xl backdrop-saturate-[1.8]">
      <div className="mx-auto flex h-16 max-w-[1680px] items-center gap-3 px-4 sm:gap-5 sm:px-6 lg:px-8">
        {/* Logo */}
        <NavLink
          to="/"
          className="group/logo flex shrink-0 items-center gap-2 transition-opacity hover:opacity-90"
        >
          {/* Icône dans un petit container gradient subtil — relie l'icône
           *  au texte gradient sans surcharge visuelle. */}
          <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-accent-from/20 to-accent-to/20 ring-1 ring-accent-to/30">
            <Gamepad2 size={ICON_SIZE.lg} className="text-accent-to" strokeWidth={2.4} />
          </span>
          {/* Logo texte : "Game" en text-text + "Stackr" en gradient.
           *  Caché sur très petit viewport pour laisser de l'air à la
           *  searchbar — l'icône suffit à identifier la marque. */}
          <span className="hidden font-bold text-lg tracking-tight sm:inline">
            <span className="text-text">Game</span>
            <span className="bg-gradient-to-r from-accent-from to-accent-to bg-clip-text text-transparent">
              Stackr
            </span>
          </span>
        </NavLink>

        {/* Desktop nav — pills avec underline gradient quand actif.
         *  Plus distinctif qu'un simple changement de couleur de texte. */}
        <nav className="hidden shrink-0 items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                cn(
                  "relative rounded-lg px-3 py-1.5 font-medium text-sm transition-colors",
                  isActive
                    ? "text-text"
                    : "text-text-muted hover:bg-bg-elevated/60 hover:text-text",
                )
              }
            >
              {({ isActive }) => (
                <>
                  {link.label}
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="-translate-x-1/2 absolute bottom-0 left-1/2 h-[2px] w-6 rounded-full bg-gradient-to-r from-accent-from to-accent-to"
                    />
                  ) : null}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* GlobalSearch : `ml-auto` pour pousser la search + les actions
         *  à droite (logo + nav restent à gauche). Sur mobile, la search
         *  prend l'espace restant via `flex-1 min-w-0`. Sur desktop, on
         *  cap à max-w-md pour ne pas s'étirer démesurément. */}
        <GlobalSearch className="ml-auto min-w-0 flex-1 sm:max-w-xs lg:max-w-md" />

        {/* Right side */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Avatar dropdown (desktop) */}
          {isUserLoading ? (
            <Skeleton className="hidden size-9 rounded-full md:block" />
          ) : user ? (
            <div ref={dropdownRef} className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setDropdownOpen((v) => !v)}
                className="rounded-full ring-1 ring-bg-divider/40 transition-all hover:ring-accent-to/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/60"
                aria-label="Menu utilisateur"
                aria-expanded={dropdownOpen}
                aria-haspopup="menu"
              >
                <Avatar username={user.username} size="sm" />
              </button>
              {dropdownOpen ? (
                <div className="absolute top-full right-0 mt-2 w-48 overflow-hidden rounded-xl border border-bg-divider bg-bg-elevated/75 shadow-popover backdrop-blur-xl">
                  <NavLink
                    to="/favorites"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2 px-3 py-2.5 text-sm text-text hover:bg-bg-chip"
                  >
                    <Bookmark size={ICON_SIZE.md} strokeWidth={2} />
                    Ma file
                  </NavLink>
                  <NavLink
                    to="/profile"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2 border-bg-divider border-t px-3 py-2.5 text-sm text-text hover:bg-bg-chip"
                  >
                    <UserIcon size={ICON_SIZE.md} strokeWidth={2} />
                    Profil
                  </NavLink>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 border-bg-divider border-t px-3 py-2.5 text-sm text-text hover:bg-bg-chip"
                  >
                    <LogOut size={ICON_SIZE.md} strokeWidth={2} />
                    Se déconnecter
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            // Anonyme : icône « Ma file » discrète (l'utilisateur connecté l'a
            // déjà dans le menu avatar) + CTA "Se connecter" gradient.
            <>
              <NavLink
                to="/favorites"
                aria-label="Ma file"
                title="Ma file"
                className={({ isActive }) =>
                  cn(
                    "hidden size-9 items-center justify-center rounded-lg transition-colors md:inline-flex",
                    isActive
                      ? "bg-bg-elevated text-text"
                      : "text-text-muted hover:bg-bg-elevated hover:text-text",
                  )
                }
              >
                <Bookmark size={ICON_SIZE.lg} strokeWidth={2} />
              </NavLink>
              <NavLink
                to={loginHref}
                className="hidden h-9 items-center rounded-lg bg-gradient-to-r from-accent-from to-accent-to px-4 font-medium text-sm text-white shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/60 md:inline-flex"
              >
                Se connecter
              </NavLink>
            </>
          )}

          {/* Mobile burger — style aligné sur les autres CTAs */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex size-9 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-bg-elevated hover:text-text md:hidden"
            aria-label="Menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? (
              <X size={ICON_SIZE.xl} strokeWidth={2} />
            ) : (
              <Menu size={ICON_SIZE.xl} strokeWidth={2} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile menu sheet */}
      {menuOpen ? (
        <div className="border-bg-divider/50 border-t bg-bg/75 backdrop-blur-xl md:hidden">
          <nav className="flex flex-col gap-1 px-4 py-3">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "rounded-lg px-3 py-2.5 font-medium text-sm transition-colors",
                    isActive
                      ? "bg-gradient-to-r from-accent-from/15 to-accent-to/15 text-text ring-1 ring-accent-to/30"
                      : "text-text-muted hover:bg-bg-elevated hover:text-text",
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
            {user ? (
              <>
                <NavLink
                  to="/favorites"
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2 rounded-lg px-3 py-2.5 font-medium text-sm transition-colors",
                      isActive
                        ? "bg-gradient-to-r from-accent-from/15 to-accent-to/15 text-text ring-1 ring-accent-to/30"
                        : "text-text-muted hover:bg-bg-elevated hover:text-text",
                    )
                  }
                >
                  <Bookmark size={ICON_SIZE.md} strokeWidth={2} />
                  Ma file
                </NavLink>
                <NavLink
                  to="/profile"
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2 rounded-lg px-3 py-2.5 font-medium text-sm transition-colors",
                      isActive
                        ? "bg-gradient-to-r from-accent-from/15 to-accent-to/15 text-text ring-1 ring-accent-to/30"
                        : "text-text-muted hover:bg-bg-elevated hover:text-text",
                    )
                  }
                >
                  <UserIcon size={ICON_SIZE.md} strokeWidth={2} />
                  Profil
                </NavLink>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void handleLogout();
                  }}
                  className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left font-medium text-sm text-text-muted transition-colors hover:bg-bg-elevated hover:text-text"
                >
                  <LogOut size={ICON_SIZE.md} strokeWidth={2} />
                  Se déconnecter
                </button>
              </>
            ) : (
              <>
                {/* Anonyme : « Ma file » accessible aussi sur mobile (le
                 *  connecté l'a dans sa section ci-dessus). */}
                <NavLink
                  to="/favorites"
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2 rounded-lg px-3 py-2.5 font-medium text-sm transition-colors",
                      isActive
                        ? "bg-gradient-to-r from-accent-from/15 to-accent-to/15 text-text ring-1 ring-accent-to/30"
                        : "text-text-muted hover:bg-bg-elevated hover:text-text",
                    )
                  }
                >
                  <Bookmark size={ICON_SIZE.md} strokeWidth={2} />
                  Ma file
                </NavLink>
                <NavLink
                  to={loginHref}
                  onClick={() => setMenuOpen(false)}
                  className="mt-1 inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-accent-from to-accent-to px-3 py-2.5 font-medium text-sm text-white shadow-sm transition-opacity hover:opacity-90"
                >
                  <UserIcon size={ICON_SIZE.md} strokeWidth={2} />
                  Se connecter
                </NavLink>
              </>
            )}
          </nav>
        </div>
      ) : null}
    </header>
  );
}

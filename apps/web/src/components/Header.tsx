import { Gamepad2, LogOut, Menu, User as UserIcon, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { useLogout, useMe } from "@/api/queries";
import { cn } from "@/lib/cn";
import { Avatar } from "./Avatar";
import { GlobalSearch } from "./GlobalSearch";
import { Skeleton } from "./Skeleton";
import { ThemeToggle } from "./ThemeToggle";

const NAV_LINKS = [
  { to: "/", label: "Accueil", end: true },
  { to: "/browse", label: "Explorer" },
];

export function Header() {
  const { data: user, isLoading: isUserLoading } = useMe();
  const logout = useLogout();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const loginHref = `/login?next=${encodeURIComponent(`${location.pathname}${location.search}`)}`;

  // Close dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [dropdownOpen]);

  const handleLogout = async () => {
    await logout.mutateAsync();
    setDropdownOpen(false);
    toast.success("Déconnecté");
    // Mode anonyme : on reste sur place plutôt que de forcer /login.
    // Si l'utilisateur était sur /profile (auth-only), ProtectedRoute
    // le redirigera de lui-même.
    navigate("/", { replace: true });
  };

  return (
    <header className="sticky top-0 z-50 border-bg-divider border-b bg-bg/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:gap-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <NavLink to="/" className="flex shrink-0 items-center gap-2">
          <Gamepad2 size={22} className="text-accent-to" strokeWidth={2.2} />
          {/* Texte logo caché en très petit viewport pour laisser de l'air à
              la searchbar — l'icône suffit à identifier la marque. */}
          <span className="hidden bg-gradient-to-r from-accent-from to-accent-to bg-clip-text font-bold text-lg text-transparent sm:inline">
            Gamestackr
          </span>
        </NavLink>

        {/* Desktop nav — entre logo et search, prend juste sa largeur naturelle. */}
        <nav className="hidden shrink-0 items-center gap-6 md:flex">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                cn(
                  "text-sm font-medium transition-colors",
                  isActive ? "text-text" : "text-text-muted hover:text-text",
                )
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        {/* GlobalSearch : prend tout l'espace restant entre la nav et les
            actions à droite. flex-1 + max-w sur desktop pour ne pas
            s'étirer démesurément sur grand écran. */}
        <GlobalSearch className="min-w-0 flex-1 lg:max-w-md" />

        {/* Right side */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <ThemeToggle />
          {/* Avatar dropdown (desktop) */}
          {isUserLoading ? (
            <Skeleton className="hidden size-9 rounded-full md:block" />
          ) : user ? (
            <div ref={dropdownRef} className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setDropdownOpen((v) => !v)}
                className="rounded-full transition-opacity hover:opacity-90"
                aria-label="Menu utilisateur"
                aria-expanded={dropdownOpen}
                aria-haspopup="menu"
              >
                <Avatar username={user.username} size="sm" />
              </button>
              {dropdownOpen ? (
                <div className="absolute top-full right-0 mt-2 w-48 overflow-hidden rounded-xl border border-bg-divider bg-bg-elevated shadow-popover">
                  <NavLink
                    to="/profile"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2 px-3 py-2.5 text-sm text-text hover:bg-bg-chip"
                  >
                    <UserIcon size={16} strokeWidth={2} />
                    Profil
                  </NavLink>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 border-bg-divider border-t px-3 py-2.5 text-sm text-text hover:bg-bg-chip"
                  >
                    <LogOut size={16} strokeWidth={2} />
                    Se déconnecter
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <NavLink
              to={loginHref}
              className="hidden rounded-lg border border-bg-divider bg-bg-elevated px-4 py-1.5 font-medium text-sm text-text transition-colors hover:bg-bg-chip md:inline-block"
            >
              Se connecter
            </NavLink>
          )}

          {/* Mobile burger */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="rounded-lg p-2 text-text hover:bg-bg-chip md:hidden"
            aria-label="Menu"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile menu sheet */}
      {menuOpen ? (
        <div className="border-bg-divider border-t md:hidden">
          <nav className="flex flex-col gap-1 px-4 py-2">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "rounded-lg px-3 py-2.5 font-medium text-sm transition-colors",
                    isActive ? "bg-bg-chip text-text" : "text-text-muted",
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
            {user ? (
              <>
                <NavLink
                  to="/profile"
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2 rounded-lg px-3 py-2.5 font-medium text-sm",
                      isActive ? "bg-bg-chip text-text" : "text-text-muted",
                    )
                  }
                >
                  <UserIcon size={16} strokeWidth={2} />
                  Profil
                </NavLink>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void handleLogout();
                  }}
                  className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left font-medium text-sm text-text-muted hover:bg-bg-chip"
                >
                  <LogOut size={16} strokeWidth={2} />
                  Se déconnecter
                </button>
              </>
            ) : (
              <NavLink
                to={loginHref}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 font-medium text-sm text-text"
              >
                <UserIcon size={16} strokeWidth={2} />
                Se connecter
              </NavLink>
            )}
          </nav>
        </div>
      ) : null}
    </header>
  );
}

import { Bookmark, LogOut, Menu, User as UserIcon, X } from "lucide-react";
import { useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { api } from "@/api/queries";
import { cn } from "@/lib/cn";
import { notify } from "@/lib/toast";
import { useDismissable } from "@/lib/useDismissable";
import { Avatar } from "./Avatar";
import { Brand } from "./Brand";
import { GlobalSearch } from "./GlobalSearch";
import { NAV_LINKS } from "./navigation";
import { Skeleton } from "./Skeleton";

const menuLink =
  "flex min-h-11 w-full items-center gap-3 rounded-button px-3 text-left text-sm font-medium text-text-muted transition-colors hover:bg-bg-chip hover:text-text aria-[current=page]:bg-accent-muted aria-[current=page]:text-accent";

function AccountLinks({
  signedIn,
  onClose,
  onLogout,
}: {
  signedIn: boolean;
  onClose: () => void;
  onLogout: () => void;
}) {
  return (
    <>
      <NavLink to="/favorites" onClick={onClose} className={menuLink}>
        <Bookmark size={18} aria-hidden />
        Ma file
      </NavLink>
      {signedIn && (
        <>
          <NavLink to="/profile" onClick={onClose} className={menuLink}>
            <UserIcon size={18} aria-hidden />
            Profil
          </NavLink>
          <button type="button" className={menuLink} onClick={onLogout}>
            <LogOut size={18} aria-hidden />
            Se déconnecter
          </button>
        </>
      )}
    </>
  );
}

export function Header() {
  const { data: user, isLoading } = api.useMe();
  const logout = api.useLogout();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const mobileRef = useRef<HTMLDivElement>(null);
  const closeMenu = () => setMenuOpen(false);
  const closeDropdown = () => setDropdownOpen(false);
  const menuOptions = { returnFocus: "escape", closeOnFocusOutside: true } as const;
  useDismissable(dropdownRef, dropdownOpen, closeDropdown, menuOptions);
  useDismissable(mobileRef, menuOpen, closeMenu, menuOptions);

  const loginHref = `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
  const handleLogout = async () => {
    await logout.mutateAsync();
    closeMenu();
    closeDropdown();
    notify.success("Déconnecté");
    navigate("/", { replace: true });
  };

  return (
    <header className="sticky top-0 z-50 border-bg-divider border-b bg-bg">
      <div className="page-shell flex h-16 items-center gap-3 lg:gap-6 xl:gap-9">
        <NavLink to="/" aria-label="GameStackr" className="inline-flex shrink-0">
          <Brand />
        </NavLink>
        <nav aria-label="Principale" className="hidden h-full items-stretch gap-5 lg:flex xl:gap-7">
          {NAV_LINKS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                cn(
                  "relative flex items-center font-medium text-sm transition-colors hover:text-text",
                  isActive
                    ? "text-accent after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-accent"
                    : "text-text-muted",
                )
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <GlobalSearch className="ml-auto min-w-0 sm:w-full sm:max-w-sm lg:flex-1" />
        <div className="hidden shrink-0 items-center gap-4 lg:flex">
          {isLoading ? (
            <Skeleton className="size-10 rounded-full" />
          ) : user ? (
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                aria-label="Menu utilisateur"
                aria-expanded={dropdownOpen}
                aria-controls={dropdownOpen ? "account-menu" : undefined}
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="grid size-11 place-items-center rounded-full"
              >
                <Avatar username={user.username} size="sm" />
              </button>
              {dropdownOpen && (
                <div
                  id="account-menu"
                  className="absolute top-full right-0 mt-3 w-56 rounded-card border border-bg-divider bg-bg-elevated p-2 shadow-popover"
                >
                  <AccountLinks signedIn onClose={closeDropdown} onLogout={handleLogout} />
                </div>
              )}
            </div>
          ) : (
            <>
              <NavLink
                to="/favorites"
                aria-label="Ma file"
                title="Ma file"
                className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 font-medium text-sm text-text-muted hover:text-text aria-[current=page]:text-accent"
              >
                <Bookmark size={19} aria-hidden />
                <span className="hidden xl:inline">Ma file</span>
              </NavLink>
              <NavLink to={loginHref} className="action-secondary px-4">
                Se connecter
              </NavLink>
            </>
          )}
        </div>
        <div ref={mobileRef} className="lg:hidden">
          <button
            type="button"
            aria-label="Menu"
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? "mobile-menu" : undefined}
            className="action-icon bg-transparent"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
          {menuOpen && (
            <nav
              id="mobile-menu"
              aria-label="Navigation mobile"
              className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-bg-divider border-y bg-bg-elevated p-4 shadow-popover"
            >
              {NAV_LINKS.map(({ to, label }) => (
                <NavLink key={to} to={to} end={to === "/"} onClick={closeMenu} className={menuLink}>
                  {label}
                </NavLink>
              ))}
              <div className="mt-3 border-bg-divider border-t pt-3">
                <AccountLinks signedIn={!!user} onClose={closeMenu} onLogout={handleLogout} />
                {!user && !isLoading && (
                  <NavLink
                    to={loginHref}
                    onClick={closeMenu}
                    className="action-primary mt-2 w-full"
                  >
                    Se connecter
                  </NavLink>
                )}
              </div>
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}

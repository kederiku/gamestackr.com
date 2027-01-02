import { Bookmark, LoaderCircle, LogOut, Menu, RefreshCw, User as UserIcon, X } from "lucide-react";
import { useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { isUnauthorized } from "@/api/client";
import { api } from "@/api/queries";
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
  loggingOut,
  onClose,
  onLogout,
}: {
  signedIn: boolean;
  loggingOut: boolean;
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
          <button
            type="button"
            className={menuLink}
            aria-busy={loggingOut}
            aria-disabled={loggingOut}
            onClick={onLogout}
          >
            {loggingOut ? (
              <LoaderCircle size={18} className="animate-spin" aria-hidden />
            ) : (
              <LogOut size={18} aria-hidden />
            )}
            Se déconnecter
          </button>
        </>
      )}
    </>
  );
}

export function Header() {
  const session = api.useMe();
  const guest = isUnauthorized(session.error);
  const user = guest ? undefined : session.data;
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
  const handleLogout = () => {
    if (logout.isPending) return;
    logout.mutate(undefined, {
      onSuccess: () => {
        closeMenu();
        closeDropdown();
        notify.success("Déconnecté");
        navigate("/", { replace: true });
      },
      onError: () => notify.error("Impossible de te déconnecter. Réessaie."),
    });
  };

  const checking = (
    <div role="status" aria-label="Vérification de ta session">
      <Skeleton className="h-11 w-full lg:size-11 lg:rounded-full" />
    </div>
  );
  const retry = (
    <button
      type="button"
      className="action-secondary px-3 text-status-error max-lg:mt-2 max-lg:w-full"
      aria-label="Compte indisponible. Réessayer"
      title="Compte indisponible. Réessayer"
      onClick={() => void session.refetch()}
    >
      <RefreshCw size={18} aria-hidden />
      Compte indisponible
    </button>
  );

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
              className="nav-indicator -mx-2 flex items-center px-2 after:inset-x-2 focus-visible:-outline-offset-4 font-medium text-sm text-text-muted transition-colors hover:text-text aria-[current=page]:text-accent"
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <GlobalSearch className="ml-auto min-w-0 sm:w-full sm:max-w-sm lg:flex-1" />
        <div className="hidden shrink-0 items-center gap-4 lg:flex">
          {session.isLoading ? (
            checking
          ) : user ? (
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                aria-label="Menu utilisateur"
                aria-expanded={dropdownOpen}
                aria-controls={dropdownOpen ? "account-menu" : undefined}
                onClick={(event) => {
                  event.currentTarget.focus();
                  setDropdownOpen(!dropdownOpen);
                }}
                className="grid size-11 place-items-center rounded-full"
              >
                <Avatar username={user.username} size="sm" />
              </button>
              {dropdownOpen && (
                <div
                  id="account-menu"
                  className="popover-in absolute top-full right-0 mt-3 w-56 rounded-card border border-bg-divider bg-bg-elevated p-2 shadow-popover"
                >
                  <AccountLinks
                    signedIn
                    loggingOut={logout.isPending}
                    onClose={closeDropdown}
                    onLogout={handleLogout}
                  />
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
              {guest ? (
                <NavLink to={loginHref} className="action-secondary px-4">
                  Se connecter
                </NavLink>
              ) : (
                retry
              )}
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
            onClick={(event) => {
              event.currentTarget.focus();
              setMenuOpen(!menuOpen);
            }}
          >
            {menuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
          {menuOpen && (
            <nav
              id="mobile-menu"
              aria-label="Navigation mobile"
              className="popover-in absolute inset-x-0 top-full overscroll-contain max-h-[calc(100dvh-4rem)] overflow-y-auto border-bg-divider border-y bg-bg-elevated p-4 shadow-popover"
            >
              {NAV_LINKS.map(({ to, label }) => (
                <NavLink key={to} to={to} end={to === "/"} onClick={closeMenu} className={menuLink}>
                  {label}
                </NavLink>
              ))}
              <div className="mt-3 border-bg-divider border-t pt-3">
                <AccountLinks
                  signedIn={!!user}
                  loggingOut={logout.isPending}
                  onClose={closeMenu}
                  onLogout={handleLogout}
                />
                {session.isLoading ? (
                  checking
                ) : guest ? (
                  <NavLink
                    to={loginHref}
                    onClick={closeMenu}
                    className="action-primary mt-2 w-full"
                  >
                    Se connecter
                  </NavLink>
                ) : !user ? (
                  retry
                ) : null}
              </div>
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}

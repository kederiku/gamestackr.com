import { Bookmark, ChevronRight, History, LogOut, Mail, Settings, Shield } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { api } from "@/api/queries";
import { Avatar } from "@/components/Avatar";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { pageMeta } from "@/lib/routeMeta";
import { notify } from "@/lib/toast";

const LINKS = [
  { to: "/favorites", title: "Ma file", icon: Bookmark },
  { to: "/profile/history", title: "Mon historique", icon: History },
  { to: "/profile/settings", title: "Paramètres du compte", icon: Settings },
];

/** Page perso (derrière `_protected`) → noindex, follow. Le titre dynamique
 *  `username · Profil` (ancien `useDocumentMeta`) n'a aucune valeur SEO sur une
 *  page non indexée : on fige « Profil » au build/SSR. */
export function meta() {
  return pageMeta({
    title: "Profil",
    description: "Tes infos de compte Gamestackr.",
    noindex: true,
  });
}

export default function ProfileRoute() {
  const navigate = useNavigate();
  const { data: user, isLoading } = api.useMe();
  const logout = api.useLogout();

  const handleLogout = async () => {
    try {
      await logout.mutateAsync();
    } catch (err) {
      // Échec réseau / 5xx : on prévient l'utilisateur. On navigue quand même
      // vers la home — le logout efface surtout des cookies serveur, et garder
      // l'utilisateur bloqué sur le profil après un clic « Se déconnecter »
      // serait pire UX. La session locale est de toute façon réputée terminée.
      notify.error(err);
    }
    // Mode anonyme : on revient à la home plutôt que de forcer /login.
    navigate("/", { replace: true });
  };

  return (
    <div className="page-shell max-w-5xl py-8 sm:py-12">
      <h1 className="h-display-xl">Profil</h1>
      {isLoading ? (
        <div className="mt-12 flex justify-center">
          <LoadingSpinner size="md" />
        </div>
      ) : user ? (
        <div className="mt-6 grid gap-4 border-bg-divider border-y py-6 sm:mt-8 sm:py-8 md:grid-cols-2 md:gap-12">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar
              username={user.username}
              size="lg"
              className="shrink-0 max-sm:size-16 max-sm:text-2xl"
            />
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <h2 className="font-bold text-2xl">{user.username}</h2>
              {user.email ? (
                <p className="mt-1 flex items-start gap-2 text-sm text-text-muted">
                  <Mail size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                  {user.email}
                </p>
              ) : null}
              {user.is_staff ? (
                <span className="mt-3 inline-flex items-center gap-1.5 font-medium text-accent text-sm">
                  <Shield size={15} aria-hidden="true" />
                  Admin
                </span>
              ) : null}
            </div>
          </div>
          <nav aria-label="Compte" className="divide-y divide-bg-divider">
            {LINKS.map(({ to, title, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className="flex min-h-16 items-center gap-3 py-3 font-medium transition-colors hover:text-accent"
              >
                <Icon size={20} aria-hidden="true" className="text-accent" />
                <span className="flex-1">{title}</span>
                <ChevronRight size={18} aria-hidden="true" className="text-text-muted" />
              </Link>
            ))}
          </nav>
        </div>
      ) : null}
      <button
        type="button"
        onClick={handleLogout}
        disabled={logout.isPending}
        className="action-secondary mt-6 w-full sm:w-auto"
      >
        <LogOut size={18} aria-hidden="true" />
        Se déconnecter
      </button>
    </div>
  );
}

import { Bookmark, ChevronRight, History, LogOut, Mail, Settings, Shield } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { api } from "@/api/queries";
import { Avatar } from "@/components/Avatar";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { pageMeta } from "@/lib/routeMeta";
import { notify } from "@/lib/toast";

/**
 * Page profil utilisateur `/profile` — infos compte + bouton déconnexion.
 *
 * WHY : page minimale derrière le gate `ProtectedRoute` (auth requise pour
 *   y accéder). Volontairement simple pour l'instant — l'app Gamestackr
 *   n'a pas de profil utilisateur riche (pas d'upload avatar, pas de bio,
 *   pas de stats publiques). Choix produit : la valeur de l'app est le
 *   catalogue + Let's Play, le profil est juste un compte technique.
 *   Logout redirige vers la home `/` (pas vers `/login`) car l'app reste
 *   100% consultable en anonyme — forcer le user vers /login après logout
 *   serait redondant et contre-productif (UX hostile).
 * STRUCTURE :
 *   - Title h1 "Profil"
 *   - Loading → spinner centré
 *   - Avatar (taille lg, 96px)
 *   - Username en h2
 *   - Email avec icône Mail (si présent — pas tous les comptes ont email)
 *   - Badge "Admin" gradient accent si `user.is_staff === true` (signal
 *     visuel pour Cedric en dev/staging — invisible chez les users normaux)
 *   - Bouton "Se déconnecter" full-width avec icône LogOut, mutation
 *     `api.useLogout()` puis navigate("/") replace
 * DEPS : `api.useMe()` + `api.useLogout()` (mutation TanStack qui invalide le
 *   cache), `Avatar`, `LoadingSpinner`. Head SEO via le `meta` export (noindex).
 */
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
    <div className="mx-auto max-w-2xl px-4 pt-8 pb-12 sm:px-6 lg:px-8">
      <h1 className="font-bold text-2xl text-text sm:text-3xl">Profil</h1>

      {isLoading ? (
        <div className="mt-12 flex justify-center">
          <LoadingSpinner size="md" />
        </div>
      ) : user ? (
        <div className="mt-8 flex flex-col items-center">
          <Avatar username={user.username} size="lg" />
          <h2 className="mt-4 font-bold text-2xl text-text">{user.username}</h2>
          {user.email ? (
            <div className="mt-1 flex items-center gap-1.5 text-sm text-text-muted">
              <Mail size={12} strokeWidth={2} />
              <span>{user.email}</span>
            </div>
          ) : null}
          {user.is_staff ? (
            <div className="mt-3 flex items-center gap-1.5 rounded-full bg-accent-muted/30 px-3 py-1">
              <Shield size={12} className="text-accent-to" strokeWidth={2.5} />
              <span className="font-semibold text-accent-to text-xs uppercase tracking-wider">
                Admin
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Section navigation — point d'entrée vers les pages liées au compte
       *  (historique, etc.). Affiché uniquement quand connecté. */}
      {user ? (
        <nav className="mt-10 space-y-2">
          <Link
            to="/favorites"
            className="group/link flex items-center gap-3 rounded-xl border border-bg-divider bg-bg-elevated px-4 py-3 transition-colors hover:bg-bg-chip"
          >
            <Bookmark size={18} strokeWidth={2} className="text-text-muted" aria-hidden="true" />
            <span className="flex-1 font-medium text-text">Ma file</span>
            <ChevronRight
              size={16}
              strokeWidth={2}
              aria-hidden="true"
              className="text-text-muted transition-transform group-hover/link:translate-x-0.5"
            />
          </Link>
          <Link
            to="/profile/history"
            className="group/link flex items-center gap-3 rounded-xl border border-bg-divider bg-bg-elevated px-4 py-3 transition-colors hover:bg-bg-chip"
          >
            <History size={18} strokeWidth={2} className="text-text-muted" aria-hidden="true" />
            <span className="flex-1 font-medium text-text">Mon historique</span>
            <ChevronRight
              size={16}
              strokeWidth={2}
              aria-hidden="true"
              className="text-text-muted transition-transform group-hover/link:translate-x-0.5"
            />
          </Link>
          <Link
            to="/profile/settings"
            className="group/link flex items-center gap-3 rounded-xl border border-bg-divider bg-bg-elevated px-4 py-3 transition-colors hover:bg-bg-chip"
          >
            <Settings size={18} strokeWidth={2} className="text-text-muted" aria-hidden="true" />
            <span className="flex-1 font-medium text-text">Paramètres du compte</span>
            <ChevronRight
              size={16}
              strokeWidth={2}
              aria-hidden="true"
              className="text-text-muted transition-transform group-hover/link:translate-x-0.5"
            />
          </Link>
        </nav>
      ) : null}

      <div className="mt-8">
        <button
          type="button"
          onClick={handleLogout}
          disabled={logout.isPending}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-bg-divider bg-bg-elevated py-3 font-semibold text-base text-text transition-colors hover:bg-bg-chip disabled:opacity-50"
        >
          <LogOut size={18} strokeWidth={2} />
          Se déconnecter
        </button>
      </div>
    </div>
  );
}

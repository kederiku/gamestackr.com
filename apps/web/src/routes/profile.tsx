import { LogOut, Mail, Shield } from "lucide-react";
import { useNavigate } from "react-router";
import { useLogout, useMe } from "@/api/queries";
import { Avatar } from "@/components/Avatar";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function ProfileRoute() {
  const navigate = useNavigate();
  const { data: user, isLoading } = useMe();
  const logout = useLogout();
  useDocumentMeta({
    title: user ? `${user.username} · Profil` : "Profil",
    description: "Tes infos de compte Gamestackr.",
  });

  const handleLogout = async () => {
    await logout.mutateAsync();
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

      <div className="mt-12">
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

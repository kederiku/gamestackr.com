import { ChevronLeft, Download, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { api } from "@/api/queries";
import { ChangePasswordForm } from "@/auth/ChangePasswordForm";
import { TwoFactorSection } from "@/auth/TwoFactorSection";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { pageMeta } from "@/lib/routeMeta";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { notify } from "@/lib/toast";

// localStorage anonyme à purger à la suppression (clean slate après effacement).
const ANON_LOCAL_KEYS = [
  STORAGE_KEYS.continueWatching,
  STORAGE_KEYS.recentlyViewed,
  STORAGE_KEYS.recentSearches,
];

/**
 * Page « Paramètres du compte » `/profile/settings` (derrière ProtectedRoute).
 *
 * Centralise les droits RGPD exerçables par l'utilisateur :
 *   - rectification (art. 16) : éditer nom/prénom/e-mail (PATCH /v1/me/) ;
 *   - portabilité/accès (art. 15/20) : télécharger ses données en JSON ;
 *   - effacement (art. 17) : supprimer son compte (confirmation par mot de
 *     passe via ConfirmDialog) — aussi requis par Apple/Google côté mobile.
 */
/** Page perso (derrière `_protected`) → noindex, follow. */
export function meta() {
  return pageMeta({
    title: "Paramètres du compte",
    description: "Gère tes données et ton compte.",
    noindex: true,
  });
}

export default function ProfileSettingsRoute() {
  const navigate = useNavigate();
  const { data: user, isLoading } = api.useMe();

  const updateProfile = api.useUpdateProfile();
  const exportData = api.useExportData();
  const deleteAccount = api.useDeleteAccount();

  const [form, setForm] = useState({ first_name: "", last_name: "", email: "" });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [password, setPassword] = useState("");

  // Resync le formulaire dès que l'utilisateur est chargé (et après un update
  // réussi qui réécrit le cache ["me"]).
  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.first_name ?? "",
        last_name: user.last_name ?? "",
        email: user.email ?? "",
      });
    }
  }, [user]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile.mutate(form, {
      onSuccess: () => notify.success("Profil mis à jour."),
      onError: (err) => notify.error(err),
    });
  };

  const handleExport = () => {
    exportData.mutate(undefined, {
      onSuccess: (data) => {
        try {
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = "gamestackr-mes-donnees.json";
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          notify.success("Export téléchargé.");
        } catch {
          notify.error("Le téléchargement a échoué.");
        }
      },
      onError: (err) => notify.error(err),
    });
  };

  const handleDelete = () => {
    deleteAccount.mutate(
      { password },
      {
        onSuccess: () => {
          for (const key of ANON_LOCAL_KEYS) {
            try {
              window.localStorage.removeItem(key);
            } catch {
              // mode privé / quota — non bloquant.
            }
          }
          notify.success("Ton compte a été supprimé.");
          navigate("/", { replace: true });
        },
        onError: (err) => notify.error(err), // garde la modale ouverte
      },
    );
  };

  return (
    <div className="mx-auto max-w-2xl px-4 pt-8 pb-12 sm:px-6 lg:px-8">
      <Link
        to="/profile"
        className="inline-flex items-center gap-1.5 text-sm text-text-muted transition-colors hover:text-text"
      >
        <ChevronLeft size={15} strokeWidth={2} aria-hidden="true" />
        <span>Retour au profil</span>
      </Link>

      <h1 className="mt-4 font-bold text-2xl text-text sm:text-3xl">Paramètres du compte</h1>

      {isLoading ? (
        <div className="mt-12 flex justify-center">
          <LoadingSpinner size="md" />
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {/* Rectification (art. 16) */}
          <section className="rounded-card border border-bg-divider bg-bg-elevated p-5">
            <h2 className="font-display font-semibold text-lg text-text">Mes informations</h2>
            <p className="mt-1 text-sm text-text-muted">
              Mets à jour tes informations personnelles.
            </p>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id="first_name"
                  label="Prénom"
                  value={form.first_name}
                  onChange={(v) => setForm((f) => ({ ...f, first_name: v }))}
                />
                <Field
                  id="last_name"
                  label="Nom"
                  value={form.last_name}
                  onChange={(v) => setForm((f) => ({ ...f, last_name: v }))}
                />
              </div>
              <Field
                id="email"
                label="Adresse e-mail"
                type="email"
                value={form.email}
                onChange={(v) => setForm((f) => ({ ...f, email: v }))}
              />
              <button
                type="submit"
                disabled={updateProfile.isPending}
                className="inline-flex h-10 items-center gap-1.5 rounded-button bg-accent-to px-4 font-medium text-sm text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {updateProfile.isPending ? (
                  <LoadingSpinner size="sm" />
                ) : (
                  <Save size={15} strokeWidth={2} aria-hidden="true" />
                )}
                <span>Enregistrer</span>
              </button>
            </form>
          </section>

          {/* Sécurité du compte : mot de passe + 2FA. */}
          <section className="rounded-card border border-bg-divider bg-bg-elevated p-5">
            <h2 className="font-display font-semibold text-lg text-text">Sécurité</h2>
            <p className="mt-1 text-sm text-text-muted">
              Gère ton mot de passe et la double authentification.
            </p>

            <div className="mt-5">
              <h3 className="font-medium text-sm text-text">Mot de passe</h3>
              <ChangePasswordForm />
            </div>

            <div className="mt-8 border-bg-divider border-t pt-5">
              <h3 className="font-medium text-sm text-text">Double authentification (2FA)</h3>
              <TwoFactorSection enabled={Boolean(user?.two_factor_enabled)} />
            </div>
          </section>

          {/* Export (art. 15 / 20) */}
          <section className="rounded-card border border-bg-divider bg-bg-elevated p-5">
            <h2 className="font-display font-semibold text-lg text-text">
              Télécharger mes données
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              Récupère une copie de tes données personnelles (profil, historique de visionnage,
              consentements) au format JSON.
            </p>
            <button
              type="button"
              onClick={handleExport}
              disabled={exportData.isPending}
              className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-button border border-bg-divider bg-bg-card px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip disabled:opacity-50"
            >
              {exportData.isPending ? (
                <LoadingSpinner size="sm" />
              ) : (
                <Download size={15} strokeWidth={2} aria-hidden="true" />
              )}
              <span>Télécharger mes données</span>
            </button>
          </section>

          {/* Effacement (art. 17) */}
          <section className="rounded-card border border-red-500/30 bg-red-500/[0.04] p-5">
            <h2 className="font-display font-semibold text-lg text-text">Supprimer mon compte</h2>
            <p className="mt-1 text-sm text-text-muted">
              Supprime définitivement ton compte et toutes les données associées (historique de
              visionnage, consentements). Cette action est{" "}
              <strong className="text-text">irréversible</strong>.
            </p>
            <button
              type="button"
              onClick={() => {
                setPassword("");
                setConfirmOpen(true);
              }}
              className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-button border border-red-500/30 bg-red-500/[0.08] px-4 font-medium text-red-300 text-sm transition-colors hover:border-red-500/50 hover:bg-red-500/15 hover:text-red-200"
            >
              <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
              <span>Supprimer mon compte</span>
            </button>
          </section>
        </div>
      )}

      {confirmOpen ? (
        <ConfirmDialog
          destructive
          title="Supprimer mon compte ?"
          description="Confirme avec ton mot de passe. Toutes tes données seront définitivement supprimées."
          confirmLabel="Supprimer définitivement"
          isPending={deleteAccount.isPending}
          confirmDisabled={password.length === 0}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={handleDelete}
        >
          <label htmlFor="delete-password" className="block">
            <span className="font-medium text-sm text-text">Mot de passe</span>
            <input
              id="delete-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-button border border-bg-divider bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-accent-to"
            />
          </label>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}

interface FieldProps {
  id: string;
  label: string;
  value: string;
  type?: string;
  onChange: (value: string) => void;
}

function Field({ id, label, value, type = "text", onChange }: FieldProps) {
  return (
    <label htmlFor={id} className="block">
      <span className="font-medium text-sm text-text">{label}</span>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 w-full rounded-button border border-bg-divider bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-accent-to"
      />
    </label>
  );
}

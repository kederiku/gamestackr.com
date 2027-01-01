import { Download, Save, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { api } from "@/api/queries";
import { ChangePasswordForm } from "@/auth/ChangePasswordForm";
import { TwoFactorSection } from "@/auth/TwoFactorSection";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { ProfileBackLink } from "@/components/profile/ProfileBackLink";
import { TextField } from "@/components/TextField";
import { pageMeta } from "@/lib/routeMeta";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { notify } from "@/lib/toast";
import { removePersistedList } from "@/lib/usePersistedList";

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
          for (const key of ANON_LOCAL_KEYS) removePersistedList(key);
          notify.success("Ton compte a été supprimé.");
          navigate("/", { replace: true });
        },
        onError: (err) => notify.error(err), // garde la modale ouverte
      },
    );
  };

  return (
    <div className="page-shell max-w-5xl pt-4 pb-14 sm:pt-6">
      <ProfileBackLink />

      <h1 className="h-display-xl">Paramètres du compte</h1>

      {isLoading ? (
        <div className="mt-12 flex justify-center">
          <LoadingSpinner size="md" />
        </div>
      ) : (
        <div className="mt-8">
          {/* Rectification (art. 16) */}
          <SettingsSection
            title="Mes informations"
            description="Mets à jour tes informations personnelles."
          >
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  id="first_name"
                  autoComplete="given-name"
                  label="Prénom"
                  value={form.first_name}
                  onChange={({ target: { value } }) =>
                    setForm((f) => ({ ...f, first_name: value }))
                  }
                />
                <TextField
                  id="last_name"
                  autoComplete="family-name"
                  label="Nom"
                  value={form.last_name}
                  onChange={({ target: { value } }) => setForm((f) => ({ ...f, last_name: value }))}
                />
              </div>
              <TextField
                id="email"
                autoComplete="email"
                label="Adresse e-mail"
                type="email"
                value={form.email}
                onChange={({ target: { value } }) => setForm((f) => ({ ...f, email: value }))}
              />
              <button type="submit" disabled={updateProfile.isPending} className="action-primary">
                {updateProfile.isPending ? (
                  <LoadingSpinner size="sm" />
                ) : (
                  <Save size={15} strokeWidth={2} aria-hidden="true" />
                )}
                <span>Enregistrer</span>
              </button>
            </form>
          </SettingsSection>

          {/* Sécurité du compte : mot de passe + 2FA. */}
          <SettingsSection
            title="Sécurité"
            description="Gère ton mot de passe et la double authentification."
          >
            <div>
              <h3 className="font-semibold text-base text-text">Mot de passe</h3>
              <ChangePasswordForm />
            </div>

            <div className="mt-8 border-bg-divider border-t pt-5">
              <h3 className="font-semibold text-base text-text">Double authentification (2FA)</h3>
              <TwoFactorSection enabled={Boolean(user?.two_factor_enabled)} />
            </div>
          </SettingsSection>

          {/* Export (art. 15 / 20) */}
          <SettingsSection
            title="Télécharger mes données"
            description="Récupère une copie de tes données personnelles (profil, historique de visionnage, consentements) au format JSON."
          >
            <button
              type="button"
              onClick={handleExport}
              disabled={exportData.isPending}
              className="action-secondary"
            >
              {exportData.isPending ? (
                <LoadingSpinner size="sm" />
              ) : (
                <Download size={15} strokeWidth={2} aria-hidden="true" />
              )}
              <span>Télécharger mes données</span>
            </button>
          </SettingsSection>

          {/* Effacement (art. 17) */}
          <SettingsSection
            title="Supprimer mon compte"
            description={
              <>
                Supprime définitivement ton compte et toutes les données associées (historique de
                visionnage, consentements). Cette action est{" "}
                <strong className="text-text">irréversible</strong>.
              </>
            }
          >
            <button
              type="button"
              onClick={() => {
                setPassword("");
                setConfirmOpen(true);
              }}
              className="action-secondary text-status-error"
            >
              <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
              <span>Supprimer mon compte</span>
            </button>
          </SettingsSection>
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
          <TextField
            label="Mot de passe"
            id="delete-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </ConfirmDialog>
      ) : null}
    </div>
  );
}

function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-5 border-bg-divider border-t py-8 md:grid-cols-[2fr_3fr] md:gap-12">
      <div>
        <h2 className="font-semibold text-xl text-text">{title}</h2>
        <p className="mt-2 text-pretty text-sm text-text-muted leading-relaxed">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

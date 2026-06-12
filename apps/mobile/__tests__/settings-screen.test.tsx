/**
 * Tests de l'écran /settings — paramètres du compte (parité RGPD avec la page
 * web /profile/settings).
 *
 * Cas couverts :
 * - Anonyme → EmptyState + bouton de connexion (push /login)
 * - Formulaire pré-rempli depuis useMe (prénom / nom / e-mail)
 * - Resync du formulaire quand le cache `me` change (après PATCH réussi,
 *   useUpdateProfile réécrit le cache → l'effet rejoue)
 * - Enregistrer → useUpdateProfile.mutate(form) + toast succès
 * - Erreur de champ DRF au PATCH → message serveur précis dans le toast
 * - Export → JSON écrit dans le cache (expo-file-system) + share sheet
 *   (expo-sharing) avec le bon URI
 * - Partage indisponible → toast explicite, pas de shareAsync
 * - Erreur API à l'export → toast avec le detail serveur
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import SettingsScreen from "@/../app/(app)/settings";
import { ApiError } from "@/api/client";
import { useAuthStore } from "@/auth/store";
import { mockRouter, SAFE_AREA_METRICS } from "./test-utils";

const mockUpdateMutate = jest.fn();
const mockExportMutate = jest.fn();
const mockShow = jest.fn();

// useMe : valeur mutable pour simuler la réécriture du cache `me` par
// useUpdateProfile (le hook fait qc.setQueryData(me, user) au succès).
let mockMeValue: {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
} | null = null;

jest.mock("@/api/queries", () => ({
  api: {
    useMe: () => ({ data: mockMeValue }),
    useUpdateProfile: () => ({ mutate: mockUpdateMutate, isPending: false }),
    useExportData: () => ({ mutate: mockExportMutate, isPending: false }),
  },
}));

jest.mock("@/components/Toast", () => ({
  useToast: () => ({ show: mockShow }),
}));

// expo-file-system (nouvelle API SDK 54+) : File écrit dans le cache puis
// expose .uri pour la share sheet. On capture les instances créées pour
// asserter create/write/delete (le fichier de données perso est TEMPORAIRE :
// supprimé après le partage, limitation de conservation RGPD).
const mockFiles: { uri: string; create: jest.Mock; write: jest.Mock; delete: jest.Mock }[] = [];

jest.mock("expo-file-system", () => ({
  Paths: { cache: "file:///cache/" },
  File: class MockFile {
    uri: string;
    create = jest.fn();
    write = jest.fn();
    delete = jest.fn();
    constructor(...parts: string[]) {
      this.uri = `file:///cache/${String(parts[parts.length - 1])}`;
      mockFiles.push(this);
    }
  },
}));

const mockIsAvailableAsync = jest.fn();
const mockShareAsync = jest.fn();

jest.mock("expo-sharing", () => ({
  isAvailableAsync: (...args: unknown[]) => mockIsAvailableAsync(...args),
  shareAsync: (...args: unknown[]) => mockShareAsync(...args),
}));

function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
}

const USER = {
  id: 1,
  username: "alice",
  first_name: "Alice",
  last_name: "Martin",
  email: "alice@example.com",
};

describe("SettingsScreen", () => {
  beforeEach(() => {
    mockUpdateMutate.mockReset();
    mockExportMutate.mockReset();
    mockShow.mockClear();
    mockIsAvailableAsync.mockReset().mockResolvedValue(true);
    mockShareAsync.mockReset().mockResolvedValue(undefined);
    mockFiles.length = 0;
    mockMeValue = { ...USER };
    useAuthStore.setState({ status: "authenticated", user: null, sessionExpired: false });
  });

  it("anonyme → EmptyState avec bouton de connexion", () => {
    useAuthStore.setState({ status: "unauthenticated", user: null, sessionExpired: false });
    render(<SettingsScreen />, { wrapper });

    expect(screen.getByText("Connecte-toi pour gérer ton compte")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("Se connecter"));
    expect(mockRouter.push).toHaveBeenCalledWith("/login");
    // Pas de formulaire rendu pour l'anonyme.
    expect(screen.queryByTestId("settings-first-name")).toBeNull();
  });

  it("pré-remplit le formulaire depuis useMe", () => {
    render(<SettingsScreen />, { wrapper });

    expect(screen.getByTestId("settings-first-name").props.value).toBe("Alice");
    expect(screen.getByTestId("settings-last-name").props.value).toBe("Martin");
    expect(screen.getByTestId("settings-email").props.value).toBe("alice@example.com");
  });

  it("resynchronise le formulaire quand le cache me change (PATCH réussi)", () => {
    const view = render(<SettingsScreen />, { wrapper });

    // L'utilisateur édite localement…
    fireEvent.changeText(screen.getByTestId("settings-first-name"), "Alicia");

    // …puis le cache `me` est réécrit par useUpdateProfile (setQueryData au
    // succès) : nouvelle identité d'objet → l'effet de resync rejoue.
    mockMeValue = { ...USER, first_name: "Alicia", last_name: "Durand" };
    view.rerender(<SettingsScreen />);

    expect(screen.getByTestId("settings-first-name").props.value).toBe("Alicia");
    expect(screen.getByTestId("settings-last-name").props.value).toBe("Durand");
  });

  it("Enregistrer → PATCH avec les valeurs du formulaire + toast succès", () => {
    mockUpdateMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    render(<SettingsScreen />, { wrapper });

    fireEvent.changeText(screen.getByTestId("settings-first-name"), "Alicia");
    fireEvent.changeText(screen.getByTestId("settings-email"), "alicia@example.com");
    fireEvent.press(screen.getByTestId("settings-save"));

    expect(mockUpdateMutate).toHaveBeenCalledWith(
      { first_name: "Alicia", last_name: "Martin", email: "alicia@example.com" },
      expect.any(Object),
    );
    expect(mockShow).toHaveBeenCalledWith("Profil mis à jour", "success");
  });

  it("erreur de champ DRF au PATCH → message serveur précis dans le toast", () => {
    mockUpdateMutate.mockImplementation((_input, opts) =>
      opts?.onError?.(
        new ApiError("Requête échouée: 400", 400, {
          email: ["Cette adresse e-mail est déjà utilisée."],
        }),
      ),
    );
    render(<SettingsScreen />, { wrapper });

    fireEvent.press(screen.getByTestId("settings-save"));

    expect(mockShow).toHaveBeenCalledWith("Cette adresse e-mail est déjà utilisée.", "error");
  });

  it("export → JSON écrit dans le cache puis share sheet avec l'URI du fichier", async () => {
    const exportPayload = { profile: { username: "alice" }, watch_history: [] };
    mockExportMutate.mockImplementation((_input, opts) => opts?.onSuccess?.(exportPayload));
    render(<SettingsScreen />, { wrapper });

    fireEvent.press(screen.getByTestId("settings-export"));

    await waitFor(() => expect(mockShareAsync).toHaveBeenCalled());

    // Fichier créé dans le cache avec le même nom que le téléchargement web.
    expect(mockFiles).toHaveLength(1);
    const file = mockFiles[0];
    if (!file) throw new Error("fichier d'export manquant");
    expect(file.uri).toBe("file:///cache/gamestackr-mes-donnees.json");
    expect(file.create).toHaveBeenCalledWith({ overwrite: true });
    expect(file.write).toHaveBeenCalledWith(JSON.stringify(exportPayload, null, 2));

    // Share sheet native sur l'URI du fichier, typée JSON.
    expect(mockShareAsync).toHaveBeenCalledWith(
      file.uri,
      expect.objectContaining({ mimeType: "application/json" }),
    );

    // Le fichier de données perso est supprimé après le partage (limitation
    // de conservation RGPD — aucune copie ne reste dans le sandbox).
    expect(file.delete).toHaveBeenCalled();
  });

  it("partage indisponible → toast explicite, pas de share sheet NI de fichier écrit", async () => {
    mockIsAvailableAsync.mockResolvedValue(false);
    mockExportMutate.mockImplementation((_input, opts) => opts?.onSuccess?.({ profile: {} }));
    render(<SettingsScreen />, { wrapper });

    fireEvent.press(screen.getByTestId("settings-export"));

    await waitFor(() =>
      expect(mockShow).toHaveBeenCalledWith("Partage indisponible sur cet appareil", "error"),
    );
    expect(mockShareAsync).not.toHaveBeenCalled();
    // Le check de dispo précède l'écriture : aucune donnée perso posée sur le
    // disque pour rien.
    expect(mockFiles).toHaveLength(0);
  });

  it("erreur API à l'export → toast avec le detail serveur", () => {
    mockExportMutate.mockImplementation((_input, opts) =>
      opts?.onError?.(new ApiError("Requête échouée: 429", 429, { detail: "Trop de requêtes." })),
    );
    render(<SettingsScreen />, { wrapper });

    fireEvent.press(screen.getByTestId("settings-export"));

    expect(mockShow).toHaveBeenCalledWith("Trop de requêtes.", "error");
    expect(mockShareAsync).not.toHaveBeenCalled();
  });
});

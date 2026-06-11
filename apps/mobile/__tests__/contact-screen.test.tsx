/**
 * Tests de l'écran Contact mobile — rendu du formulaire, validation des
 * requis (pas de soumission incomplète), soumission heureuse → état succès,
 * chemin d'erreur (toast d'erreur + formulaire conservé) et pré-remplissage
 * utilisateur connecté (gap 83 — audit mobile-quality).
 *
 * Pas de mock du time-trap anti-spam : `dataUpdatedAt: 1_000` (epoch 1970)
 * rend l'attente d'âge minimal du token immédiatement écoulée.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import ContactScreen from "@/../app/(app)/contact";
import { SAFE_AREA_METRICS } from "./test-utils";

const mockMutateAsync = jest.fn();
const mockShow = jest.fn();
const mockTokenRefetch = jest.fn();
// Valeur mutable pour simuler un utilisateur connecté ou non.
let mockMeData: { username: string; email: string } | undefined;

jest.mock("@/api/queries", () => ({
  api: {
    useMe: () => ({ data: mockMeData }),
    useFeedbackFormToken: () => ({
      data: { token: "tok-1" },
      dataUpdatedAt: 1_000,
      refetch: mockTokenRefetch,
    }),
    useSubmitContact: () => ({ mutateAsync: mockMutateAsync, isPending: false }),
  },
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));

jest.mock("@/components/Toast", () => ({
  useToast: () => ({ show: mockShow }),
}));

function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
}

function fillValidForm() {
  fireEvent.changeText(screen.getByTestId("contact-name"), "Alice");
  fireEvent.changeText(screen.getByTestId("contact-email"), "alice@example.com");
  fireEvent.changeText(screen.getByTestId("contact-message"), "Bonjour, super app !");
}

describe("ContactScreen", () => {
  beforeEach(() => {
    mockMutateAsync.mockReset().mockResolvedValue({ id: 1 });
    mockShow.mockClear();
    mockTokenRefetch.mockClear();
    mockMeData = undefined;
  });

  it("rend le formulaire (nom, e-mail, sujet, message)", () => {
    render(<ContactScreen />, { wrapper });
    expect(screen.getByTestId("contact-name")).toBeTruthy();
    expect(screen.getByTestId("contact-email")).toBeTruthy();
    expect(screen.getByTestId("contact-subject")).toBeTruthy();
    expect(screen.getByTestId("contact-message")).toBeTruthy();
    expect(screen.getByTestId("contact-submit")).toBeTruthy();
  });

  it("ne soumet pas tant que les champs requis sont vides", () => {
    render(<ContactScreen />, { wrapper });
    fireEvent.press(screen.getByTestId("contact-submit"));
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  it("soumet avec form_token + website vide puis affiche le remerciement", async () => {
    render(<ContactScreen />, { wrapper });
    fillValidForm();
    fireEvent.changeText(screen.getByTestId("contact-subject"), "Suggestion");
    fireEvent.press(screen.getByTestId("contact-submit"));

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith({
        name: "Alice",
        email: "alice@example.com",
        subject: "Suggestion",
        message: "Bonjour, super app !",
        form_token: "tok-1",
        website: "",
      });
    });

    // État succès : le formulaire est remplacé par le message de remerciement.
    await waitFor(() => {
      expect(screen.getByText(/Merci pour ton message/i)).toBeTruthy();
    });
    expect(screen.queryByTestId("contact-submit")).toBeNull();
    expect(mockShow).toHaveBeenCalledWith("Message envoyé", "success");
  });

  // ─── Gap 83 : chemin d'erreur ─────────────────────────────────────────────

  it("erreur de soumission : affiche un toast d'erreur et conserve le formulaire avec les saisies", async () => {
    // On simule un rejet réseau générique (pas un ApiError structuré).
    mockMutateAsync.mockRejectedValue(new Error("Network error"));

    render(<ContactScreen />, { wrapper });
    fillValidForm();
    fireEvent.press(screen.getByTestId("contact-submit"));

    // Le toast d'erreur doit être affiché.
    await waitFor(() => {
      expect(mockShow).toHaveBeenCalledWith(expect.any(String), "error");
    });

    // Le formulaire est toujours affiché (pas de transition vers l'état succès).
    expect(screen.queryByText(/Merci pour ton message/i)).toBeNull();
    expect(screen.getByTestId("contact-submit")).toBeTruthy();

    // Les saisies sont conservées (re-soumission possible).
    expect(screen.getByTestId("contact-name").props.value).toBe("Alice");
    expect(screen.getByTestId("contact-email").props.value).toBe("alice@example.com");
    expect(screen.getByTestId("contact-message").props.value).toBe("Bonjour, super app !");
  });

  it("erreur de soumission : le formulaire reste soumettable après l'échec", async () => {
    // Premier appel : échec ; second appel : succès.
    mockMutateAsync.mockRejectedValueOnce(new Error("Timeout")).mockResolvedValueOnce({ id: 2 });

    render(<ContactScreen />, { wrapper });
    fillValidForm();

    // Première tentative → erreur.
    fireEvent.press(screen.getByTestId("contact-submit"));
    await waitFor(() => {
      expect(mockShow).toHaveBeenCalledWith(expect.any(String), "error");
    });

    // Deuxième tentative → succès.
    fireEvent.press(screen.getByTestId("contact-submit"));
    await waitFor(() => {
      expect(screen.getByText(/Merci pour ton message/i)).toBeTruthy();
    });
  });

  // ─── Gap 83 : utilisateur connecté → pré-remplissage ─────────────────────

  it("pré-remplit nom et e-mail depuis `me` quand les champs sont vides (utilisateur connecté)", async () => {
    mockMeData = { username: "alice42", email: "alice@example.com" };

    render(<ContactScreen />, { wrapper });

    // Le pré-remplissage se fait via useEffect sur `me`.
    await waitFor(() => {
      expect(screen.getByTestId("contact-name").props.value).toBe("alice42");
      expect(screen.getByTestId("contact-email").props.value).toBe("alice@example.com");
    });
  });

  it("ne remplace pas une saisie déjà commencée par le pré-remplissage `me`", () => {
    // L'utilisateur tape d'abord, puis `me` arrive.
    mockMeData = undefined;
    const { rerender } = render(<ContactScreen />, { wrapper });

    fireEvent.changeText(screen.getByTestId("contact-name"), "Bob");
    fireEvent.changeText(screen.getByTestId("contact-email"), "bob@exemple.com");

    // Simule l'arrivée de `me` : le useEffect ne doit pas écraser les saisies.
    mockMeData = { username: "alice42", email: "alice@example.com" };
    rerender(<ContactScreen />);

    expect(screen.getByTestId("contact-name").props.value).toBe("Bob");
    expect(screen.getByTestId("contact-email").props.value).toBe("bob@exemple.com");
  });
});

/**
 * Tests de la modale de signalement — catégories proposées selon la cible,
 * message obligatoire pour « Autre », soumission heureuse (cible unique +
 * form_token + website vide), fermeture (inerte pendant la soumission) et
 * pré-remplissage non destructif de l'e-mail.
 *
 * Pas de mock du time-trap anti-spam : `dataUpdatedAt: 1_000` (epoch 1970)
 * rend l'attente d'âge minimal du token immédiatement écoulée.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ReportModal } from "@/feedback/ReportModal";

const mockMutateAsync = jest.fn();
const mockShow = jest.fn();
const mockTokenRefetch = jest.fn();
let mockMe: { email: string } | undefined;

jest.mock("@/api/queries", () => ({
  api: {
    useMe: () => ({ data: mockMe }),
    useFeedbackFormToken: () => ({
      data: { token: "tok-1" },
      dataUpdatedAt: 1_000,
      refetch: mockTokenRefetch,
    }),
    useSubmitReport: () => ({ mutateAsync: mockMutateAsync, isPending: false }),
  },
}));

jest.mock("@/components/Toast", () => ({
  useToast: () => ({ show: mockShow }),
}));

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA}>{children}</SafeAreaProvider>;
}

const GAME_TARGET = { kind: "game", id: 42, label: "Outer Wilds" } as const;
const VIDEO_TARGET = { kind: "video", id: 7, label: "Épisode 1" } as const;

describe("ReportModal", () => {
  beforeEach(() => {
    mockMutateAsync.mockReset().mockResolvedValue({ id: 1 });
    mockShow.mockClear();
    mockTokenRefetch.mockClear();
    mockMe = undefined;
  });

  it("propose les catégories fiche pour un jeu (pas les catégories vidéo)", () => {
    render(<ReportModal target={GAME_TARGET} visible onClose={jest.fn()} />, { wrapper });
    expect(screen.getByText("Information incorrecte")).toBeTruthy();
    expect(screen.getByText("Information manquante")).toBeTruthy();
    expect(screen.getByText("Autre")).toBeTruthy();
    expect(screen.queryByText("La vidéo ne se lance pas")).toBeNull();
    expect(screen.queryByText("Vidéo supprimée ou indisponible")).toBeNull();
  });

  it("propose les catégories vidéo pour une vidéo", () => {
    render(<ReportModal target={VIDEO_TARGET} visible onClose={jest.fn()} />, { wrapper });
    expect(screen.getByText("La vidéo ne se lance pas")).toBeTruthy();
    expect(screen.getByText("Vidéo supprimée ou indisponible")).toBeTruthy();
    expect(screen.getByText("Autre")).toBeTruthy();
    expect(screen.queryByText("Information incorrecte")).toBeNull();
  });

  it("exige un message pour la catégorie « Autre »", async () => {
    render(<ReportModal target={GAME_TARGET} visible onClose={jest.fn()} />, { wrapper });
    fireEvent.press(screen.getByTestId("report-category-OTHER"));
    fireEvent.press(screen.getByTestId("report-submit"));

    expect(await screen.findByText(/Décris le problème/i)).toBeTruthy();
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  it("soumet la cible unique avec form_token + website vide puis ferme", async () => {
    const onClose = jest.fn();
    render(<ReportModal target={GAME_TARGET} visible onClose={onClose} />, { wrapper });
    fireEvent.press(screen.getByTestId("report-category-INCORRECT_INFO"));
    fireEvent.changeText(screen.getByTestId("report-message"), "La date de sortie est fausse");
    fireEvent.press(screen.getByTestId("report-submit"));

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith({
        game: 42,
        company: undefined,
        video: undefined,
        category: "INCORRECT_INFO",
        message: "La date de sortie est fausse",
        form_token: "tok-1",
        website: "",
      });
    });
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(mockShow).toHaveBeenCalledWith("Merci pour ton signalement", "success");
  });

  it("se ferme via le bouton de fermeture", () => {
    const onClose = jest.fn();
    render(<ReportModal target={GAME_TARGET} visible onClose={onClose} />, { wrapper });
    fireEvent.press(screen.getByTestId("report-close"));
    expect(onClose).toHaveBeenCalled();
  });

  it("ignore la fermeture pendant la soumission, puis ferme au succès", async () => {
    let resolveSubmit: (value: { id: number }) => void = () => {};
    mockMutateAsync.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSubmit = resolve;
        }),
    );
    const onClose = jest.fn();
    render(<ReportModal target={GAME_TARGET} visible onClose={onClose} />, { wrapper });
    fireEvent.press(screen.getByTestId("report-category-INCORRECT_INFO"));
    fireEvent.press(screen.getByTestId("report-submit"));
    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalled();
    });

    // Soumission en cours : bouton fermer et backdrop sont inertes.
    fireEvent.press(screen.getByTestId("report-close"));
    fireEvent.press(screen.getByLabelText("Fermer le signalement"));
    expect(onClose).not.toHaveBeenCalled();

    resolveSubmit({ id: 1 });
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it("pré-remplit l'e-mail à l'arrivée de `me` sans écraser une saisie en cours", () => {
    const onClose = jest.fn();
    const { rerender } = render(<ReportModal target={GAME_TARGET} visible onClose={onClose} />, {
      wrapper,
    });
    fireEvent.changeText(screen.getByTestId("report-email"), "saisie@exemple.com");

    mockMe = { email: "moi@exemple.com" };
    rerender(<ReportModal target={GAME_TARGET} visible onClose={onClose} />);

    expect(screen.getByTestId("report-email").props.value).toBe("saisie@exemple.com");
  });

  it("pré-remplit l'e-mail depuis `me` quand le champ est vide", () => {
    const onClose = jest.fn();
    const { rerender } = render(<ReportModal target={GAME_TARGET} visible onClose={onClose} />, {
      wrapper,
    });

    mockMe = { email: "moi@exemple.com" };
    rerender(<ReportModal target={GAME_TARGET} visible onClose={onClose} />);

    expect(screen.getByTestId("report-email").props.value).toBe("moi@exemple.com");
  });
});

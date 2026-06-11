/**
 * Tests de l'écran Contact mobile — rendu du formulaire, validation des
 * requis (pas de soumission incomplète) et soumission heureuse → état succès.
 *
 * `waitForFormTokenAge` est mocké (partiel, requireActual) pour ne pas
 * attendre les 3 s du time-trap anti-spam en test.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import ContactScreen from "@/../app/(app)/contact";

const mockMutateAsync = jest.fn();
const mockShow = jest.fn();
const mockTokenRefetch = jest.fn();

jest.mock("@gamestackr/api-client", () => ({
  ...jest.requireActual("@gamestackr/api-client"),
  waitForFormTokenAge: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@/api/queries", () => ({
  api: {
    useMe: () => ({ data: undefined }),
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

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA}>{children}</SafeAreaProvider>;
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
});

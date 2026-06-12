/**
 * Tests du login mobile en deux temps (2FA).
 *
 * Login direct (`authenticated`) → navigation. Login `2fa_required` → bascule
 * sur l'écran de saisie du code (le pendingToken reste en mémoire, jamais en
 * SecureStore) → `completeTwoFactorLogin` (code TOTP ou code de récupération).
 *
 * Cas couverts :
 * - Redirect si déjà connecté (deep link gamestackr://login) + safeNext
 * - Repli RGPD comptes legacy (acceptTerms appelé avec terms + privacy)
 * - Mentions légales (liens CGU + confidentialité via expo-web-browser)
 * - Erreur credentials (message inline + toast, reset à la modification)
 * - Erreur code 2FA invalide (message inline, pas de navigation)
 * - Retour in-flow depuis la 2FA (identifiants conservés) + rappel du compte
 * - Garde double-submit (isPending=true → mutate non rappelé)
 */

import { LEGAL_URLS } from "@gamestackr/constants";
import { fireEvent, render, screen } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import LoginScreen from "@/../app/login";
import { SAFE_AREA_METRICS } from "./test-utils";

const mockLoginMutate = jest.fn();
const mockCompleteMutate = jest.fn();
const mockAcceptTermsMutate = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockShow = jest.fn();

// isPending piloté par test pour la garde double-submit.
let mockLoginIsPending = false;
let mockCompleteIsPending = false;

// Params de route pilotés par test (deep link ?next=).
const mockSearchParams: Record<string, string | undefined> = {};

// Statut auth piloté par test (redirect déjà connecté).
const mockAuthStatus = { value: "unauthenticated" };

jest.mock("@/api/queries", () => ({
  api: {
    useLogin: () => ({ mutate: mockLoginMutate, isPending: mockLoginIsPending }),
    useCompleteTwoFactorLogin: () => ({
      mutate: mockCompleteMutate,
      isPending: mockCompleteIsPending,
    }),
    useAcceptTerms: () => ({ mutate: mockAcceptTermsMutate }),
  },
}));

jest.mock("@/auth/store", () => ({
  // biome-ignore lint/suspicious/noExplicitAny: sélecteur Zustand stubbé
  useAuthStore: (selector: any) => selector({ status: mockAuthStatus.value }),
}));

jest.mock("expo-router", () => {
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const React = require("react") as any;
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const { Text } = require("react-native") as any;
  return {
    useRouter: () => ({ replace: mockReplace, push: mockPush }),
    useLocalSearchParams: () => mockSearchParams,
    // Marqueur testable — même contrat que le mock global de jest.setup.ts.
    Redirect: ({ href }: { href: string }) =>
      React.createElement(Text, { testID: `redirect-${href}` }, `Redirect:${href}`),
  };
});

jest.mock("@/components/Toast", () => ({
  useToast: () => ({ show: mockShow }),
}));

function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
}

function submitCredentials() {
  fireEvent.changeText(screen.getByTestId("login-username"), "alice");
  fireEvent.changeText(screen.getByTestId("login-password"), "hunter2hunter2");
  fireEvent.press(screen.getByTestId("login-submit"));
}

describe("LoginScreen — 2FA", () => {
  beforeEach(() => {
    mockLoginMutate.mockReset();
    mockCompleteMutate.mockReset();
    mockAcceptTermsMutate.mockReset();
    mockReplace.mockClear();
    mockPush.mockClear();
    mockShow.mockClear();
    (WebBrowser.openBrowserAsync as jest.Mock).mockClear();
    mockLoginIsPending = false;
    mockCompleteIsPending = false;
    mockAuthStatus.value = "unauthenticated";
    for (const key of Object.keys(mockSearchParams)) {
      delete mockSearchParams[key];
    }
  });

  // ── Redirect déjà connecté + safeNext ──────────────────────────────────────

  it("déjà connecté → Redirect immédiat vers la home (deep link gamestackr://login)", () => {
    mockAuthStatus.value = "authenticated";
    render(<LoginScreen />, { wrapper });

    expect(screen.getByTestId("redirect-/(app)/(tabs)")).toBeTruthy();
    // Le formulaire n'est pas rendu du tout.
    expect(screen.queryByTestId("login-username")).toBeNull();
  });

  it("déjà connecté avec ?next interne → Redirect vers la cible", () => {
    mockAuthStatus.value = "authenticated";
    mockSearchParams.next = "/games/zelda";
    render(<LoginScreen />, { wrapper });

    expect(screen.getByTestId("redirect-/games/zelda")).toBeTruthy();
  });

  it("déjà connecté avec ?next=/login → safeNext replie sur la home (pas de boucle)", () => {
    mockAuthStatus.value = "authenticated";
    mockSearchParams.next = "/login";
    render(<LoginScreen />, { wrapper });

    expect(screen.getByTestId("redirect-/(app)/(tabs)")).toBeTruthy();
  });

  it("statut loading → pas de Redirect, l'écran reste utilisable", () => {
    // login.tsx : seul "authenticated" redirige — l'hydratation en cours ne
    // doit pas éjecter un anonyme qui veut se connecter.
    mockAuthStatus.value = "loading";
    render(<LoginScreen />, { wrapper });

    expect(screen.queryByTestId("redirect-/(app)/(tabs)")).toBeNull();
    expect(screen.getByTestId("login-username")).toBeTruthy();
  });

  it("login réussi avec ?next sanitisé → navigue vers la cible (et rejette //)", () => {
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "authenticated", user: { id: 1 } }),
    );
    mockSearchParams.next = "/games/zelda";
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    expect(mockReplace).toHaveBeenCalledWith("/games/zelda");
  });

  it("login réussi avec ?next=//attacker.com → replie sur la home (open redirect)", () => {
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "authenticated", user: { id: 1 } }),
    );
    mockSearchParams.next = "//attacker.com";
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    expect(mockReplace).toHaveBeenCalledWith("/(app)/(tabs)");
  });

  // ── Mentions légales ────────────────────────────────────────────────────────

  it("ouvre les CGU et la politique de confidentialité dans le navigateur in-app", () => {
    // Rappel RGPD : la connexion pose le consentement (acceptTerms), les liens
    // CGU + confidentialité doivent être consultables depuis l'écran même.
    render(<LoginScreen />, { wrapper });

    fireEvent.press(screen.getByTestId("login-legal-terms"));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(LEGAL_URLS.terms);

    fireEvent.press(screen.getByTestId("login-legal-privacy"));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(LEGAL_URLS.privacy);
  });

  it("login direct (authenticated) → navigue vers la home", () => {
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "authenticated", user: { id: 1 } }),
    );
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    expect(mockReplace).toHaveBeenCalledWith("/(app)/(tabs)");
    // Le champ code 2FA n'est pas affiché.
    expect(screen.queryByTestId("twofa-code")).toBeNull();
  });

  it("login direct (authenticated) → acceptTerms appelé pour terms ET privacy (repli RGPD)", () => {
    // login.tsx l.56-62 : onAuthenticated appelle acceptTerms.mutate deux fois,
    // fire-and-forget (idempotent côté serveur, comptes legacy sans consentement
    // explicite).
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "authenticated", user: { id: 1 } }),
    );
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    expect(mockAcceptTermsMutate).toHaveBeenCalledWith({ document_type: "terms" });
    expect(mockAcceptTermsMutate).toHaveBeenCalledWith({ document_type: "privacy" });
    expect(mockAcceptTermsMutate).toHaveBeenCalledTimes(2);
  });

  it("2fa_required → bascule sur l'écran code sans poser de session", () => {
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "2fa_required", pendingToken: "pending-xyz" }),
    );
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    // On reste sur l'écran login : navigation NON déclenchée, étape code visible.
    expect(mockReplace).not.toHaveBeenCalled();
    expect(screen.getByTestId("twofa-code")).toBeTruthy();
  });

  it("complète la 2FA avec le code TOTP en passant le pendingToken", () => {
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "2fa_required", pendingToken: "pending-xyz" }),
    );
    mockCompleteMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    fireEvent.changeText(screen.getByTestId("twofa-code"), "123456");
    fireEvent.press(screen.getByTestId("twofa-submit"));

    expect(mockCompleteMutate).toHaveBeenCalledWith(
      { pendingToken: "pending-xyz", code: "123456" },
      expect.any(Object),
    );
    expect(mockReplace).toHaveBeenCalledWith("/(app)/(tabs)");
  });

  it("complétion 2FA réussie → acceptTerms appelé pour terms ET privacy (repli RGPD)", () => {
    // Même repli RGPD que le login direct : onAuthenticated est commun aux deux
    // chemins (login.tsx l.56-62).
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "2fa_required", pendingToken: "pending-xyz" }),
    );
    mockCompleteMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    fireEvent.changeText(screen.getByTestId("twofa-code"), "123456");
    fireEvent.press(screen.getByTestId("twofa-submit"));

    expect(mockAcceptTermsMutate).toHaveBeenCalledWith({ document_type: "terms" });
    expect(mockAcceptTermsMutate).toHaveBeenCalledWith({ document_type: "privacy" });
    expect(mockAcceptTermsMutate).toHaveBeenCalledTimes(2);
  });

  it("affiche le rappel du compte (« Code pour @username ») en mode TOTP uniquement", () => {
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "2fa_required", pendingToken: "pending-xyz" }),
    );
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    // Mode TOTP : rappel visible avec le username de l'étape credentials.
    expect(screen.getByTestId("twofa-account")).toHaveTextContent("Code pour @alice");

    // Mode récupération : le rappel disparaît (le sous-titre suffit).
    fireEvent.press(screen.getByTestId("twofa-toggle-mode"));
    expect(screen.queryByTestId("twofa-account")).toBeNull();
  });

  it("retour in-flow depuis la 2FA → revient aux credentials sans les perdre", () => {
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "2fa_required", pendingToken: "pending-xyz" }),
    );
    render(<LoginScreen />, { wrapper });
    submitCredentials();
    expect(screen.getByTestId("twofa-code")).toBeTruthy();

    fireEvent.press(screen.getByTestId("twofa-back"));

    // L'étape 2FA est démontée, le formulaire credentials réapparaît…
    expect(screen.queryByTestId("twofa-code")).toBeNull();
    // …avec les identifiants saisis conservés (l'écran login n'a jamais été
    // démonté : seul le pendingToken a été effacé).
    expect(screen.getByTestId("login-username").props.value).toBe("alice");
    expect(screen.getByTestId("login-password").props.value).toBe("hunter2hunter2");
    // Aucune navigation déclenchée par le retour.
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("permet de basculer sur un code de récupération", () => {
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "2fa_required", pendingToken: "pending-xyz" }),
    );
    mockCompleteMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    fireEvent.press(screen.getByTestId("twofa-toggle-mode"));
    fireEvent.changeText(screen.getByTestId("twofa-recovery"), "ABCD-EFGH");
    fireEvent.press(screen.getByTestId("twofa-submit"));

    expect(mockCompleteMutate).toHaveBeenCalledWith(
      { pendingToken: "pending-xyz", recoveryCode: "ABCD-EFGH" },
      expect.any(Object),
    );
  });

  it("ouvre l'écran mot de passe oublié", () => {
    render(<LoginScreen />, { wrapper });
    fireEvent.press(screen.getByTestId("login-to-forgot-password"));
    expect(mockPush).toHaveBeenCalledWith("/forgot-password");
  });

  // ── Chemins d'erreur ───────────────────────────────────────────────────────

  it("erreur credentials → affiche le message inline et un toast error", () => {
    // login.tsx l.81-87 : onError pose le message inline ET envoie un toast.
    mockLoginMutate.mockImplementation((_input, opts) => opts?.onError?.());
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    // Message inline visible dans le DOM.
    expect(screen.getByText("Identifiants incorrects")).toBeTruthy();
    // Toast déclenché avec la sévérité "error".
    expect(mockShow).toHaveBeenCalledWith("Identifiants incorrects", "error");
    // Aucune navigation.
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("erreur credentials → le message inline disparaît dès qu'on modifie un champ", () => {
    // login.tsx l.97-102 : onChangeCredential efface errorMessage.
    mockLoginMutate.mockImplementation((_input, opts) => opts?.onError?.());
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    // Message présent après l'erreur.
    expect(screen.getByText("Identifiants incorrects")).toBeTruthy();

    // Modification du champ username → message effacé.
    fireEvent.changeText(screen.getByTestId("login-username"), "alice2");
    expect(screen.queryByText("Identifiants incorrects")).toBeNull();
  });

  it("erreur code 2FA invalide → affiche le message inline sans naviguer", () => {
    // TwoFactorLoginForm.tsx l.41-48 : onError de complete.mutate.
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "2fa_required", pendingToken: "pending-xyz" }),
    );
    mockCompleteMutate.mockImplementation((_input, opts) => opts?.onError?.());
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    fireEvent.changeText(screen.getByTestId("twofa-code"), "999999");
    fireEvent.press(screen.getByTestId("twofa-submit"));

    // Message d'erreur 2FA visible.
    expect(screen.getByText("Code invalide ou expiré.")).toBeTruthy();
    // Pas de navigation — l'utilisateur reste sur l'étape 2FA.
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("garde double-submit : login.isPending=true → mutate non rappelé", () => {
    // login.tsx l.67 : if (login.isPending) return — empêche deux mutations
    // concurrentes (onSubmitEditing + bouton déclenchés simultanément).
    mockLoginIsPending = true;
    render(<LoginScreen />, { wrapper });

    // On tente de soumettre le formulaire malgré isPending=true.
    fireEvent.changeText(screen.getByTestId("login-username"), "alice");
    fireEvent.changeText(screen.getByTestId("login-password"), "hunter2hunter2");
    fireEvent.press(screen.getByTestId("login-submit"));

    expect(mockLoginMutate).not.toHaveBeenCalled();
  });
});

/**
 * Tests de RecoveryCodesPanel et de clipboard.ts.
 *
 * RecoveryCodesPanel :
 *   - chaque code est rendu en Text selectable
 *   - bouton "Tout copier" absent quand canCopy=false
 *   - copie réussie → toast "Codes copiés" + label "Copiés" puis retour après 2s
 *   - copyText qui échoue → toast info "Copie indisponible…"
 *   - bouton "Partager" toujours présent (Share.share natif, équivalent du
 *     « Télécharger (.txt) » web) → share sheet avec les codes joints
 *   - Share.share qui rejette → toast info, pas de crash
 *
 * clipboard.ts (comportement réel dans ce build) :
 *   - expo-clipboard absent → canCopy false, copyText false sans exception
 *   - cache module-level : deux appels canCopy() → résultat cohérent
 *
 * Note d'architecture : jest.mock() est hoisted au niveau fichier par Babel,
 * il n'est pas possible de changer le résultat d'un jest.mock dans un describe.
 * On utilise une variable mutable `mockCanCopy` pour simuler les deux états
 * (clipboard disponible / indisponible) sans resetModules (qui invaliderait React).
 * Les tests isolés du module clipboard utilisent le comportement réel du build
 * (expo-clipboard absent) qu'on peut vérifier directement.
 */

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Share } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { RecoveryCodesPanel } from "@/security/RecoveryCodesPanel";
import { SAFE_AREA_METRICS } from "./test-utils";

// ─── Mock Toast ───────────────────────────────────────────────────────────────
const mockShow = jest.fn();

jest.mock("@/components/Toast", () => ({
  useToast: () => ({ show: mockShow }),
}));

// ─── Mock clipboard — variable mutable pour contrôler canCopy entre tests ─────
// Jest hoist jest.mock() au niveau fichier : on ne peut pas changer le mock
// par describe. Une variable mutable pilotée en beforeEach est la seule façon
// fiable de switcher l'état sans resetModules.
let mockCanCopy = false;
const mockCopyText = jest.fn();

jest.mock("@/security/clipboard", () => ({
  canCopy: () => mockCanCopy,
  copyText: (...args: unknown[]) => mockCopyText(...args),
}));

// ─── Wrapper ──────────────────────────────────────────────────────────────────
function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
}

const CODES = ["AAAA-1111", "BBBB-2222", "CCCC-3333"];

beforeEach(() => {
  mockShow.mockClear();
  mockCopyText.mockReset();
  mockCanCopy = false;
});

// ─── Tests RecoveryCodesPanel — clipboard indisponible ────────────────────────
describe("RecoveryCodesPanel — clipboard indisponible (canCopy=false)", () => {
  beforeEach(() => {
    mockCanCopy = false;
  });

  it("rend chaque code en Text selectable", () => {
    render(<RecoveryCodesPanel codes={CODES} />, { wrapper });

    for (const code of CODES) {
      expect(screen.getByText(code)).toBeTruthy();
    }
  });

  it("n'affiche pas le bouton 'Tout copier' quand canCopy=false", () => {
    render(<RecoveryCodesPanel codes={CODES} />, { wrapper });

    expect(screen.queryByTestId("recovery-codes-copy")).toBeNull();
  });
});

// ─── Tests RecoveryCodesPanel — clipboard disponible ─────────────────────────
describe("RecoveryCodesPanel — clipboard disponible (canCopy=true)", () => {
  beforeEach(() => {
    mockCanCopy = true;
  });

  it("affiche le bouton 'Tout copier'", () => {
    render(<RecoveryCodesPanel codes={CODES} />, { wrapper });

    expect(screen.getByTestId("recovery-codes-copy")).toBeTruthy();
  });

  it("tap 'Tout copier' → copyText appelé avec codes joints, toast 'Codes copiés', label 'Copiés'", async () => {
    mockCopyText.mockResolvedValue(true);
    jest.useFakeTimers();

    render(<RecoveryCodesPanel codes={CODES} />, { wrapper });

    fireEvent.press(screen.getByTestId("recovery-codes-copy"));

    await waitFor(() => {
      expect(mockCopyText).toHaveBeenCalledWith(CODES.join("\n"));
      expect(mockShow).toHaveBeenCalledWith("Codes copiés", "success");
    });

    // Le label passe immédiatement à "Copiés".
    expect(screen.getByText("Copiés")).toBeTruthy();

    // Après 2 secondes, le label revient à "Tout copier".
    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(screen.getByText("Tout copier")).toBeTruthy();

    jest.useRealTimers();
  });

  it("copyText qui échoue (false) → toast info 'Copie indisponible…', label reste 'Tout copier'", async () => {
    mockCopyText.mockResolvedValue(false);

    render(<RecoveryCodesPanel codes={CODES} />, { wrapper });

    fireEvent.press(screen.getByTestId("recovery-codes-copy"));

    await waitFor(() => {
      expect(mockShow).toHaveBeenCalledWith(
        "Copie indisponible — appuie longuement sur un code",
        "info",
      );
    });

    // Le label ne passe pas à "Copiés".
    expect(screen.queryByText("Copiés")).toBeNull();
    expect(screen.getByText("Tout copier")).toBeTruthy();
  });
});

// ─── Tests RecoveryCodesPanel — partage natif (Share.share) ───────────────────
describe("RecoveryCodesPanel — partage natif", () => {
  let shareSpy: jest.SpyInstance;

  beforeEach(() => {
    shareSpy = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as never);
  });

  afterEach(() => {
    shareSpy.mockRestore();
  });

  it("affiche 'Partager' même quand le clipboard est indisponible", () => {
    mockCanCopy = false;
    render(<RecoveryCodesPanel codes={CODES} />, { wrapper });

    // Share.share est une API RN core, toujours présente — contrairement au
    // clipboard (module optionnel), le bouton est inconditionnel.
    expect(screen.getByTestId("recovery-codes-share")).toBeTruthy();
  });

  it("tap 'Partager' → Share.share avec les codes joints par lignes", async () => {
    render(<RecoveryCodesPanel codes={CODES} />, { wrapper });

    fireEvent.press(screen.getByTestId("recovery-codes-share"));

    await waitFor(() => {
      expect(shareSpy).toHaveBeenCalledWith({
        title: "Codes de récupération gamestackr",
        message: CODES.join("\n"),
      });
    });
    // Pas de toast de succès : Share.share résout aussi sur dismiss.
    expect(mockShow).not.toHaveBeenCalled();
  });

  it("Share.share qui rejette → toast info, pas de crash", async () => {
    shareSpy.mockRejectedValue(new Error("not available"));
    render(<RecoveryCodesPanel codes={CODES} />, { wrapper });

    fireEvent.press(screen.getByTestId("recovery-codes-share"));

    await waitFor(() => {
      expect(mockShow).toHaveBeenCalledWith(
        "Partage indisponible — copie les codes manuellement",
        "info",
      );
    });
  });
});

// ─── Tests clipboard.ts — comportement réel du build ─────────────────────────
// Dans ce build, expo-clipboard n'est pas installé : require("expo-clipboard")
// throw "Cannot find module". On importe le vrai module (pas le mock) via
// jest.requireActual pour valider le comportement de chargement paresseux.

describe("clipboard.ts — comportement réel (expo-clipboard absent)", () => {
  it("canCopy() retourne false car expo-clipboard est absent dans ce build", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { canCopy } = jest.requireActual("@/security/clipboard") as {
      canCopy: () => boolean;
    };

    expect(canCopy()).toBe(false);
  });

  it("copyText() retourne false sans lever d'exception car expo-clipboard est absent", async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { copyText } = jest.requireActual("@/security/clipboard") as {
      copyText: (v: string) => Promise<boolean>;
    };

    const result = await copyText("test value");
    expect(result).toBe(false);
  });

  it("deux appels canCopy() → résultat identique (cache module-level stable)", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { canCopy } = jest.requireActual("@/security/clipboard") as {
      canCopy: () => boolean;
    };

    const first = canCopy();
    const second = canCopy();
    // Les deux appels doivent retourner le même résultat (cache cohérent).
    expect(first).toBe(second);
    // Dans ce build, les deux valent false.
    expect(first).toBe(false);
  });
});

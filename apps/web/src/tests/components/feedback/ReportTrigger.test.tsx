/**
 * Tests du déclencheur de signalement — libellé par cible + montage
 * conditionnel de la modale (prérequis du focus-trap).
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ReportTrigger } from "@/feedback/ReportTrigger";
import { withQueryClient } from "../../utils";

// Neutralise le time-trap du token (cf. ReportDialog.test.tsx).
vi.mock("@gamestackr/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@gamestackr/api-client")>();
  return { ...actual, waitForFormTokenAge: () => Promise.resolve() };
});

describe("ReportTrigger", () => {
  it("fiche : « Signaler une erreur », modale fermée par défaut", () => {
    render(withQueryClient(<ReportTrigger target={{ kind: "game", id: 1, label: "Celeste" }} />));
    expect(screen.getByRole("button", { name: /signaler une erreur/i })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("vidéo : « Signaler un problème »", () => {
    render(
      withQueryClient(<ReportTrigger target={{ kind: "video", id: 2, label: "Épisode 1" }} />),
    );
    expect(screen.getByRole("button", { name: /signaler un problème/i })).toBeInTheDocument();
  });

  it("ouvre la modale au clic puis la démonte à la fermeture (Annuler)", async () => {
    const user = userEvent.setup();
    render(withQueryClient(<ReportTrigger target={{ kind: "game", id: 1, label: "Celeste" }} />));

    await user.click(screen.getByRole("button", { name: /signaler une erreur/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /annuler/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

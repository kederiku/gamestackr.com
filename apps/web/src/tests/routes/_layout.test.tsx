/**
 * Test de l'ErrorBoundary du shell app (`routes/_layout.tsx`).
 *
 * Vérifie le contrat clé du quick-win : une erreur d'une route ENFANT est captée
 * au niveau du layout et l'écran d'erreur s'affiche EN PRÉSERVANT le chrome
 * (Header + Footer). Sans cette boundary, l'erreur remonterait à l'ErrorBoundary
 * racine (root.tsx) qui remplace tout le sous-arbre → page nue sans navigation.
 */

import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ErrorBoundary } from "@/routes/_layout";
import { renderRoute } from "../utils";

function CrashComponent(): never {
  throw new Error("Boom — crash d'une route enfant");
}

describe("_layout — ErrorBoundary", () => {
  it("rend l'écran d'erreur en préservant le chrome (Header + Footer)", async () => {
    // react-router logge l'erreur capturée → on silence le bruit de la sortie.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    renderRoute(
      [
        {
          path: "/",
          errorElement: <ErrorBoundary />,
          children: [{ index: true, Component: CrashComponent }],
        },
      ],
      { initialEntries: ["/"] },
    );

    // Écran d'erreur générique (RouteError) affiché…
    expect(await screen.findByText(/quelque chose s'est mal passé/i)).toBeInTheDocument();
    // …ET chrome préservé : la nav « Pages légales » est propre au Footer, donc
    // sa présence prouve que le shell entoure bien l'écran d'erreur.
    expect(screen.getByRole("navigation", { name: /pages légales/i })).toBeInTheDocument();

    spy.mockRestore();
  });
});

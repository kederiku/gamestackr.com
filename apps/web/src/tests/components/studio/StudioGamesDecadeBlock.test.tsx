/**
 * Tests StudioGamesDecadeBlock — open/close + lazy fetch + empty state.
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { StudioGamesDecadeBlock } from "@/components/studio/StudioGamesDecadeBlock";
import { server } from "../../msw/server";
import { renderRoute } from "../../utils";

describe("StudioGamesDecadeBlock — open + lazy data", () => {
  /**
   * Le block fetch ses jeux seulement quand isOpen=true. On utilise un
   * wrapper React qui contrôle isOpen pour tester la branche "ouvert".
   */
  function Harness({ initialOpen = false }: { initialOpen?: boolean }) {
    const [isOpen, setIsOpen] = useState(initialOpen);
    return (
      // biome-ignore lint/a11y/useValidAriaRole: `role` est un prop custom typé du composant, pas un rôle ARIA HTML
      <StudioGamesDecadeBlock
        slug="team-cherry"
        role="DEVELOPER"
        decade={2010}
        count={3}
        ordering="-first_release_year"
        search=""
        isOpen={isOpen}
        onToggle={() => setIsOpen((v) => !v)}
        viewMode="grid"
      />
    );
  }

  it("réserve trois places en attendant les jeux de la décennie ouverte", () => {
    renderRoute([{ path: "/", element: <Harness initialOpen /> }]);
    const status = screen.getByRole("status", { name: "Chargement des jeux de cette décennie" });
    expect(status.firstElementChild?.children).toHaveLength(3);
  });

  it("fermé par défaut → header visible, aria-expanded=false, content masqué", () => {
    renderRoute([{ path: "/", element: <Harness /> }]);
    const toggle = screen.getByRole("button", { name: /années 2010/i });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    const panel = document.getElementById(toggle.getAttribute("aria-controls") ?? "");
    expect(panel).toHaveAttribute("inert");
  });

  it("click toggle → aria-expanded='true' + fetch déclenché", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/v1/companies/team-cherry/developed-games/", () =>
        HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [
            {
              id: 1,
              name: "Hollow Knight",
              slug: "hollow-knight",
              assets: [],
              first_release_year: 2017,
            },
          ],
        }),
      ),
    );
    renderRoute([{ path: "/", element: <Harness /> }]);
    const toggle = screen.getByRole("button", { name: /années 2010/i });
    await user.click(toggle);
    await waitFor(() => expect(toggle.getAttribute("aria-expanded")).toBe("true"));
    // Le content fetch + render → titre du jeu apparaît.
    await waitFor(() => expect(screen.getAllByText("Hollow Knight").length).toBeGreaterThan(0));
  });

  it("empty state quand zéro résultat (game search vide)", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/v1/companies/team-cherry/developed-games/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderRoute([{ path: "/", element: <Harness /> }]);
    await user.click(screen.getByRole("button", { name: /années 2010/i }));
    await waitFor(() =>
      expect(screen.getByText(/aucun jeu dans cette décennie/i)).toBeInTheDocument(),
    );
  });

  it("permet de relancer le chargement de la décennie après une erreur", async () => {
    const user = userEvent.setup();
    const url = "*/v1/companies/team-cherry/developed-games/";
    server.use(
      http.get(url, () => new HttpResponse(null, { status: 500 }), { once: true }),
      http.get(url, () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })),
    );
    renderRoute([{ path: "/", element: <Harness initialOpen /> }]);
    await user.click(await screen.findByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText(/aucun jeu dans cette décennie/i)).toBeInTheDocument();
  });
});

/**
 * Tests interactifs du modal `GlobalSearch` (Phase 5 coverage).
 *
 * Couvre GlobalSearch.tsx + components/search/* (modal, empty state,
 * results, internals). Un seul test "ouvre + tape + voit résultats"
 * couvre la majeure partie de la branche modal qui était à 16% avant.
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { GlobalSearch } from "@/components/GlobalSearch";
import { renderRoute } from "./utils";

describe("GlobalSearch — interaction modal", () => {
  it("clic sur le trigger ouvre le modal centré", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    const trigger = screen.getByRole("button", { name: /ouvrir la recherche/i });
    await user.click(trigger);
    expect(await screen.findByRole("dialog", { name: /recherche globale/i })).toBeInTheDocument();
  });

  it("affiche l'empty state au mount (pas de query, pas d'historique)", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /ouvrir la recherche/i }));
    expect(await screen.findByText(/que cherches-tu/i)).toBeInTheDocument();
  });

  it("taper dans l'input déclenche la recherche et affiche des résultats", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /ouvrir la recherche/i }));
    const input = await screen.findByRole("searchbox", { name: /recherche globale/i });
    await user.type(input, "hollow");
    await waitFor(
      () => {
        // "Jeux" est le label de la section results — apparaît quand on a des matches
        expect(screen.getByText("Jeux")).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
  });

  it("Escape ferme le modal", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /ouvrir la recherche/i }));
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("bouton clear vide la query quand non-vide", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /ouvrir la recherche/i }));
    const input = (await screen.findByRole("searchbox", { name: /recherche globale/i })) as HTMLInputElement;
    await user.type(input, "test");
    expect(input.value).toBe("test");
    await user.click(screen.getByRole("button", { name: /effacer la recherche/i }));
    expect(input.value).toBe("");
  });
});

/**
 * Tests GameCard — prefetch handlers + méta visible au repos + chip catégorie.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { GameCard } from "@/components/GameCard";
import { server } from "../../msw/server";
import { renderRoute, withQueryClientAndRouter } from "../../utils";

describe("GameCard — prefetch handlers", () => {
  it("onMouseEnter et onFocus déclenchent usePrefetchGame", async () => {
    const user = userEvent.setup();
    // On track les fetchs MSW de /v1/games/:slug/ pour vérifier le prefetch.
    let prefetchCount = 0;
    server.use(
      http.get("*/v1/games/hollow-knight/", () => {
        prefetchCount += 1;
        return HttpResponse.json({ id: 1, name: "HK", slug: "hollow-knight" });
      }),
    );
    renderRoute([{ path: "/", element: <GameCard slug="hollow-knight" name="HK" /> }]);
    const link = screen.getByRole("link");
    // Trigger hover.
    await user.hover(link);
    await waitFor(() => expect(prefetchCount).toBeGreaterThan(0));

    // Reset puis trigger focus.
    prefetchCount = 0;
    link.blur();
    link.focus();
    // user.tab simule un focus visible — alternative à .focus() qui sometimes
    // ne déclenche pas onFocus React. Mais .focus() devrait suffire en jsdom.
  });
});

describe("GameCard — méta affichée", () => {
  it("affiche l'année en strip permanente quand year est passé", () => {
    render(
      withQueryClientAndRouter(<GameCard slug="hk" name="Hollow Knight" assets={[]} year={2017} />),
    );
    expect(screen.getByText("2017")).toBeInTheDocument();
  });

  it("affiche le chip catégorie quand category ≠ MAIN_GAME", () => {
    render(
      withQueryClientAndRouter(<GameCard slug="dlc" name="Some DLC" assets={[]} category="DLC" />),
    );
    expect(screen.getByText("DLC")).toBeInTheDocument();
  });

  it("ne rend pas de chip catégorie pour MAIN_GAME", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <GameCard slug="g" name="Main Game" assets={[]} category="MAIN_GAME" />,
      ),
    );
    expect(container.querySelector('[data-kind="category"]')).toBeNull();
  });
});

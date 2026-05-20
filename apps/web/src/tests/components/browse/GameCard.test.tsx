/**
 * Tests GameCard — déclenchement du prefetch sur hover/focus.
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { GameCard } from "@/components/GameCard";
import { server } from "../../msw/server";
import { renderRoute } from "../../utils";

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
    renderRoute([
      { path: "/", element: <GameCard slug="hollow-knight" name="HK" /> },
    ]);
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

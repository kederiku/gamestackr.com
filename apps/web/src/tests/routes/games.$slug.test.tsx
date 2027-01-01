import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { Outlet } from "react-router";
import { expect, it } from "vitest";
import GameDetailRoute from "@/routes/games.$slug";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

it("conserve le main unique du layout et les ancres de la fiche jeu", async () => {
  renderRoute(
    [
      {
        element: (
          <main>
            <Outlet />
          </main>
        ),
        children: [{ path: "/games/:slug", Component: GameDetailRoute }],
      },
    ],
    { initialEntries: ["/games/hollow-knight"] },
  );
  expect(
    await screen.findByRole("heading", { name: "Hollow Knight", level: 1 }),
  ).toBeInTheDocument();
  expect(screen.getAllByRole("main")).toHaveLength(1);
  const tabs = screen.getAllByRole("tab");
  expect(tabs.length).toBeGreaterThan(0);
  for (const tab of tabs) {
    const id = tab.getAttribute("aria-controls");
    expect(id).toMatch(/^section-/);
    expect(document.getElementById(id ?? "")).toBeInTheDocument();
  }
});

it("la relance des autres jeux de la franchise conserve la fiche ouverte", async () => {
  const user = userEvent.setup();
  server.use(http.get("*/v1/games/", () => HttpResponse.error(), { once: true }));
  renderRoute([{ path: "/games/:slug", Component: GameDetailRoute }], {
    initialEntries: ["/games/hollow-knight"],
  });
  const title = await screen.findByRole("heading", { name: "Hollow Knight", level: 1 });
  expect(await screen.findByRole("alert")).toHaveTextContent(/autres jeux de la franchise/);
  await user.click(screen.getByRole("button", { name: "Réessayer" }));
  expect(await screen.findByRole("link", { name: /Celeste/ })).toHaveAttribute(
    "href",
    "/games/celeste",
  );
  expect(title).toBeVisible();
});

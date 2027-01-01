import { screen } from "@testing-library/react";
import { Outlet } from "react-router";
import { expect, it } from "vitest";
import GameDetailRoute from "@/routes/games.$slug";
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

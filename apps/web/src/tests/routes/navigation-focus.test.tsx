import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link } from "react-router";
import { expect, it, vi } from "vitest";
import Root from "@/root";
import { renderRoute } from "../utils";

vi.mock("@/styles/globals.css", () => ({}));

function setup() {
  return renderRoute([
    {
      Component: Root,
      children: [
        {
          path: "/",
          element: (
            <main id="contenu" tabIndex={-1}>
              <Link to="/catalogue">Parcourir</Link>
              <Link to="/saisie">Modifier</Link>
            </main>
          ),
        },
        {
          path: "/catalogue",
          element: (
            <main id="contenu" tabIndex={-1}>
              <h1>Catalogue</h1>
              <Link to="?page=2">Suite</Link>
            </main>
          ),
        },
        {
          path: "/saisie",
          element: (
            <main id="contenu" tabIndex={-1}>
              <input ref={(field) => field?.focus()} aria-label="Adresse" />
            </main>
          ),
        },
      ],
    },
  ]);
}

it("place le focus au début du nouveau contenu sans le reprendre au changement de filtre", async () => {
  const user = userEvent.setup();
  setup();
  expect(document.body).toHaveFocus();
  await user.tab();
  expect(screen.getByRole("link", { name: "Parcourir" })).toHaveFocus();
  await user.keyboard("{Enter}");
  await screen.findByRole("heading", { name: "Catalogue" });
  expect(screen.getByRole("main")).toHaveFocus();
  await user.tab();
  const next = screen.getByRole("link", { name: "Suite" });
  expect(next).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(next).toHaveFocus();
});

it("respecte le focus déjà donné à un champ par la destination", async () => {
  const user = userEvent.setup();
  setup();
  await user.click(screen.getByRole("link", { name: "Modifier" }));
  expect(await screen.findByRole("textbox")).toHaveFocus();
});

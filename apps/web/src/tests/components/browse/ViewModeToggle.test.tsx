import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it } from "vitest";
import { type BrowseViewMode, ViewModeToggle } from "@/components/browse/ViewModeToggle";

function Toggle() {
  const [mode, setMode] = useState<BrowseViewMode>("grid");
  return <ViewModeToggle mode={mode} onChange={setMode} />;
}

it("laisse les raccourcis du navigateur intacts", async () => {
  const user = userEvent.setup();
  render(<Toggle />);
  const grid = screen.getByRole("button", { name: "Affichage en grille" });
  grid.focus();
  await user.keyboard("{Alt>}{ArrowLeft}{/Alt}");
  expect(grid).toHaveFocus();
  expect(grid).toHaveAttribute("aria-pressed", "true");
});

it("les flèches changent le mode et le focus, sans déplacer celui-ci en dehors du groupe", async () => {
  const user = userEvent.setup();
  render(<Toggle />);
  const grid = screen.getByRole("button", { name: "Affichage en grille" });
  const list = screen.getByRole("button", { name: "Affichage en liste" });
  await user.tab();
  expect(grid).toHaveFocus();
  await user.keyboard("{ArrowRight}");
  expect(list).toHaveFocus();
  expect(list).toHaveAttribute("aria-pressed", "true");
  expect(grid).toHaveAttribute("aria-pressed", "false");
  await user.keyboard("{Home}");
  expect(grid).toHaveFocus();
  expect(grid).toHaveAttribute("aria-pressed", "true");
  await user.keyboard("{ArrowLeft}");
  expect(list).toHaveFocus();
});

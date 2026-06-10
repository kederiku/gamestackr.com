/**
 * Tests WatchActionsMenu — kebab partagé des cards de visionnage
 * (ContinueWatching / HistoryRow) : toggle, actions reset/remove, fermeture
 * Escape + clic en dehors, a11y (aria-expanded / aria-haspopup / role=menu).
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { WatchActionsMenu } from "@/components/watch/WatchActionsMenu";

function renderMenu(overrides: Partial<Parameters<typeof WatchActionsMenu>[0]> = {}) {
  const onReset = vi.fn();
  const onRemove = vi.fn();
  render(
    <WatchActionsMenu
      triggerLabel="Actions pour Episode 1"
      menuLabel="Actions pour Episode 1"
      triggerClassName="grid size-7"
      triggerIdleClassName="opacity-0"
      onReset={onReset}
      onRemove={onRemove}
      removeLabel="Retirer de l'historique"
      {...overrides}
    />,
  );
  return { onReset, onRemove };
}

describe("WatchActionsMenu", () => {
  it("menu fermé par défaut, trigger avec aria-expanded/haspopup", () => {
    renderMenu();
    const trigger = screen.getByRole("button", { name: "Actions pour Episode 1" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("click trigger ouvre le menu avec les deux actions, re-click ferme", async () => {
    const user = userEvent.setup();
    renderMenu();
    const trigger = screen.getByRole("button", { name: "Actions pour Episode 1" });
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu", { name: "Actions pour Episode 1" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /recommencer du début/i })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /retirer de l'historique/i })).toBeInTheDocument();
    await user.click(trigger);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("click sur « Recommencer » appelle onReset et ferme le menu", async () => {
    const user = userEvent.setup();
    const { onReset, onRemove } = renderMenu();
    await user.click(screen.getByRole("button", { name: "Actions pour Episode 1" }));
    await user.click(screen.getByRole("menuitem", { name: /recommencer du début/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(onRemove).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("click sur l'action remove appelle onRemove et ferme le menu", async () => {
    const user = userEvent.setup();
    const { onReset, onRemove } = renderMenu({ removeLabel: "Retirer de la liste" });
    await user.click(screen.getByRole("button", { name: "Actions pour Episode 1" }));
    await user.click(screen.getByRole("menuitem", { name: /retirer de la liste/i }));
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onReset).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("Escape ferme le menu", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByRole("button", { name: "Actions pour Episode 1" }));
    expect(screen.getByRole("menu")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  });

  it("mousedown en dehors ferme le menu", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByRole("button", { name: "Actions pour Episode 1" }));
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  });
});

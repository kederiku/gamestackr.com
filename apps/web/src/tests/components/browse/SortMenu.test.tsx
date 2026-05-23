/**
 * Tests SortMenu — dropdown trigger / open / select option / Escape (P1).
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SortMenu } from "@/components/browse/SortMenu";
import { withQueryClientAndRouter } from "../../utils";

describe("SortMenu — dropdown interaction (P1)", () => {
  it("affiche le label de l'option active dans le trigger", () => {
    render(withQueryClientAndRouter(<SortMenu ordering="name" onChange={vi.fn()} />));
    expect(screen.getByRole("button", { name: /A → Z/i })).toBeInTheDocument();
  });

  it("click trigger ouvre le menu listbox", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<SortMenu ordering="-created_at" onChange={vi.fn()} />));
    await user.click(screen.getByRole("button", { name: /récents/i }));
    expect(screen.getByRole("listbox", { name: /trier par/i })).toBeInTheDocument();
    // Les 5 options visibles.
    expect(screen.getAllByRole("option").length).toBe(5);
  });

  it("click sur option appelle onChange et ferme le menu", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(withQueryClientAndRouter(<SortMenu ordering="-created_at" onChange={onChange} />));
    await user.click(screen.getByRole("button", { name: /récents/i }));

    // Click l'option "A → Z" — option role visible dans le menu déplié.
    const options = screen.getAllByRole("option");
    const alpha = options.find((o) => o.textContent?.includes("A → Z"));
    if (alpha) await user.click(alpha);

    expect(onChange).toHaveBeenCalledWith("name");
    // Le menu se ferme après sélection.
    await waitFor(() =>
      expect(screen.queryByRole("listbox", { name: /trier par/i })).not.toBeInTheDocument(),
    );
  });

  it("Escape ferme le menu", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<SortMenu ordering="-created_at" onChange={vi.fn()} />));
    await user.click(screen.getByRole("button", { name: /récents/i }));
    expect(screen.getByRole("listbox", { name: /trier par/i })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("listbox", { name: /trier par/i })).not.toBeInTheDocument(),
    );
  });
});

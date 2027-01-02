/**
 * Tests SortMenu — dropdown trigger / open / select option / Escape (P1).
 */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SortMenu } from "@/components/browse/SortMenu";
import { withQueryClientAndRouter } from "../../utils";

describe("SortMenu — dropdown interaction (P1)", () => {
  it("affiche le label de l'option active dans le trigger", () => {
    render(withQueryClientAndRouter(<SortMenu ordering="name" onChange={vi.fn()} />));
    expect(screen.getByRole("button", { name: /A → Z/i })).toBeInTheDocument();
  });

  it("ferme la liste quand Tab place le focus sur la commande suivante", async () => {
    const user = userEvent.setup();
    render(
      <>
        <SortMenu ordering="name" onChange={vi.fn()} />
        <button type="button">Suite</button>
      </>,
    );
    await user.click(screen.getByRole("button", { name: /A → Z/i }));
    expect(screen.getByRole("listbox")).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Suite" })).toHaveFocus();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("ferme la liste et rend le focus au bouton de tri avec Maj+Tab", async () => {
    const user = userEvent.setup();
    render(<SortMenu ordering="name" onChange={vi.fn()} />);
    const trigger = screen.getByRole("button", { name: /A → Z/i });
    await user.click(trigger);
    await user.tab({ shift: true });
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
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

  it("Échap ferme le menu et rend le focus au bouton de tri", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<SortMenu ordering="-created_at" onChange={vi.fn()} />));
    const trigger = screen.getByRole("button", { name: /récents/i });
    await user.click(trigger);
    expect(screen.getByRole("listbox", { name: /trier par/i })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("listbox", { name: /trier par/i })).not.toBeInTheDocument(),
    );
    expect(trigger).toHaveFocus();
  });
});

describe("SortMenu — navigation clavier listbox (M5)", () => {
  /** Récupère l'option pointée par aria-activedescendant du listbox. */
  function activeOptionLabel(listbox: HTMLElement): string | null {
    const id = listbox.getAttribute("aria-activedescendant");
    if (!id) return null;
    return document.getElementById(id)?.textContent ?? null;
  }

  it.each([
    "ArrowDown",
    "ArrowUp",
  ])("ouvre le tri avec %s et annonce le critère choisi", async (key) => {
    const user = userEvent.setup();
    render(<SortMenu ordering="name" onChange={vi.fn()} />);
    const trigger = screen.getByRole("button", { name: "Trier par A → Z" });
    trigger.focus();
    await user.keyboard(`{${key}}`);
    const listbox = screen.getByRole("listbox");
    expect(listbox).toHaveFocus();
    expect(activeOptionLabel(listbox)).toBe("A → Z");
    await user.keyboard("{Escape}");
    expect(trigger).toHaveFocus();
  });

  it("ne traite pas une touche de composition comme une commande de sélection", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SortMenu ordering="name" onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: /A → Z/ }));
    const listbox = screen.getByRole("listbox");
    fireEvent.keyDown(listbox, { key: "Enter", isComposing: true });
    expect(onChange).not.toHaveBeenCalled();
    expect(listbox).toHaveFocus();
  });

  it("garde l’option active en vue dans un menu de hauteur limitée", async () => {
    const user = userEvent.setup();
    render(<SortMenu ordering="name" onChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /A → Z/ }));
    const last = screen.getByRole("option", { name: "Année (ancien)" });
    last.scrollIntoView = vi.fn();
    await user.keyboard("{End}");
    expect(last.scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
  });

  it("ouvre avec l'option active surlignée (aria-activedescendant)", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<SortMenu ordering="name" onChange={vi.fn()} />));
    await user.click(screen.getByRole("button", { name: /A → Z/i }));
    const listbox = screen.getByRole("listbox", { name: /trier par/i });
    await waitFor(() => expect(activeOptionLabel(listbox)).toMatch(/A → Z/));
  });

  it("ArrowDown déplace le highlight vers l'option suivante", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<SortMenu ordering="-created_at" onChange={vi.fn()} />));
    await user.click(screen.getByRole("button", { name: /récents/i }));
    const listbox = screen.getByRole("listbox", { name: /trier par/i });
    await waitFor(() => expect(activeOptionLabel(listbox)).toMatch(/récents/i));
    await user.keyboard("{ArrowDown}");
    expect(activeOptionLabel(listbox)).toMatch(/A → Z/);
  });

  it("ArrowUp ne dépasse pas la première option", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<SortMenu ordering="-created_at" onChange={vi.fn()} />));
    await user.click(screen.getByRole("button", { name: /récents/i }));
    const listbox = screen.getByRole("listbox", { name: /trier par/i });
    await waitFor(() => expect(activeOptionLabel(listbox)).toMatch(/récents/i));
    await user.keyboard("{ArrowUp}");
    expect(activeOptionLabel(listbox)).toMatch(/récents/i);
  });

  it("End saute à la dernière option, Home revient à la première", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<SortMenu ordering="-created_at" onChange={vi.fn()} />));
    await user.click(screen.getByRole("button", { name: /récents/i }));
    const listbox = screen.getByRole("listbox", { name: /trier par/i });
    await waitFor(() => expect(activeOptionLabel(listbox)).toMatch(/récents/i));
    await user.keyboard("{End}");
    expect(activeOptionLabel(listbox)).toMatch(/année \(ancien\)/i);
    await user.keyboard("{Home}");
    expect(activeOptionLabel(listbox)).toMatch(/récents/i);
  });

  it("Enter sélectionne l'option surlignée et ferme", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(withQueryClientAndRouter(<SortMenu ordering="-created_at" onChange={onChange} />));
    await user.click(screen.getByRole("button", { name: /récents/i }));
    const listbox = screen.getByRole("listbox", { name: /trier par/i });
    await waitFor(() => expect(activeOptionLabel(listbox)).toMatch(/récents/i));
    // Descend sur "A → Z" puis valide au clavier.
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenCalledWith("name");
    await waitFor(() =>
      expect(screen.queryByRole("listbox", { name: /trier par/i })).not.toBeInTheDocument(),
    );
  });

  it("Space sélectionne aussi l'option surlignée", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(withQueryClientAndRouter(<SortMenu ordering="-created_at" onChange={onChange} />));
    await user.click(screen.getByRole("button", { name: /récents/i }));
    const listbox = screen.getByRole("listbox", { name: /trier par/i });
    await waitFor(() => expect(activeOptionLabel(listbox)).toMatch(/récents/i));
    await user.keyboard("{ArrowDown}{ArrowDown}[Space]");
    expect(onChange).toHaveBeenCalledWith("-name");
  });

  it("les options sont sorties du flux Tab (tabIndex=-1)", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<SortMenu ordering="-created_at" onChange={vi.fn()} />));
    await user.click(screen.getByRole("button", { name: /récents/i }));
    const listbox = screen.getByRole("listbox", { name: /trier par/i });
    for (const opt of within(listbox).getAllByRole("option")) {
      expect(opt).toHaveAttribute("tabindex", "-1");
    }
  });
});

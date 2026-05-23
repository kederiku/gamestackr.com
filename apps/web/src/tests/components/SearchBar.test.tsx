/**
 * Tests SearchBar — keyboard branches (Enter/Escape/keys) + clear + placeholder.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SearchBar } from "@/components/SearchBar";

describe("SearchBar — keyboard branches", () => {
  it("Enter blur le champ", async () => {
    const user = userEvent.setup();
    render(<SearchBar value="hello" onChange={() => {}} />);
    const input = screen.getByRole("searchbox") as HTMLInputElement;
    input.focus();
    expect(document.activeElement).toBe(input);
    await user.keyboard("{Enter}");
    expect(document.activeElement).not.toBe(input);
  });

  it("Escape vide la value via onChange('')", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SearchBar value="hello" onChange={onChange} />);
    const input = screen.getByRole("searchbox");
    input.focus();
    await user.keyboard("{Escape}");
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("autre touche → ni Enter ni Escape", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SearchBar value="x" onChange={onChange} />);
    const input = screen.getByRole("searchbox");
    input.focus();
    await user.keyboard("a");
    expect(onChange).toHaveBeenCalledWith("xa");
  });

  it("click clear (X) → onChange('')", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SearchBar value="text" onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: /effacer/i }));
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("value vide → bouton X masqué", () => {
    render(<SearchBar value="" onChange={() => {}} />);
    expect(screen.queryByRole("button", { name: /effacer/i })).not.toBeInTheDocument();
  });

  it("placeholder custom → aria-label = placeholder", () => {
    render(<SearchBar value="" onChange={() => {}} placeholder="Chercher un jeu" />);
    expect(screen.getByLabelText("Chercher un jeu")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// SearchBar — rendu de base (de components.test.tsx)
// ---------------------------------------------------------------------------

describe("SearchBar", () => {
  it("met à jour la valeur via onChange", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SearchBar value="" onChange={onChange} />);
    await user.type(screen.getByPlaceholderText("Rechercher"), "witcher");
    expect(onChange).toHaveBeenCalled();
  });

  it("affiche le bouton clear quand non vide", () => {
    render(<SearchBar value="witcher" onChange={() => {}} />);
    expect(screen.getByLabelText("Effacer")).toBeInTheDocument();
  });

  it("ne montre pas le bouton clear quand vide", () => {
    render(<SearchBar value="" onChange={() => {}} />);
    expect(screen.queryByLabelText("Effacer")).not.toBeInTheDocument();
  });
});

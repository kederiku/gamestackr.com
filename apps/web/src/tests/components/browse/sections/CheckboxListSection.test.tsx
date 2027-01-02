/**
 * Tests CheckboxListSection — search + pagination "Afficher plus" + onToggle.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CheckboxListSection } from "@/components/browse/sections/CheckboxListSection";

describe("CheckboxListSection — branches + functions", () => {
  const items = Array.from({ length: 25 }, (_, i) => ({
    id: i + 1,
    name: `Item ${String.fromCharCode(65 + (i % 26))}${i}`,
  }));

  it("items undefined → returns null", () => {
    const { container } = render(
      <CheckboxListSection title="Test" items={undefined} selectedIds={[]} onToggle={() => {}} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("items vide → returns null", () => {
    const { container } = render(
      <CheckboxListSection title="Test" items={[]} selectedIds={[]} onToggle={() => {}} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("rend 10 items par défaut + bouton 'Afficher plus (15)'", () => {
    render(
      <CheckboxListSection title="Genres" items={items} selectedIds={[]} onToggle={() => {}} />,
    );
    expect(screen.getByText(/afficher plus \(15\)/i)).toBeInTheDocument();
  });

  it("click 'Afficher plus' → +10 items + remaining=5", async () => {
    const user = userEvent.setup();
    render(
      <CheckboxListSection title="Genres" items={items} selectedIds={[]} onToggle={() => {}} />,
    );
    await user.click(screen.getByRole("button", { name: /afficher plus \(15\)/i }));
    expect(screen.getByText(/afficher plus \(5\)/i)).toBeInTheDocument();
  });

  it("au clavier, place le focus sur la première case ajoutée même à la dernière page", async () => {
    const user = userEvent.setup();
    render(
      <CheckboxListSection title="Genres" items={items} selectedIds={[1]} onToggle={vi.fn()} />,
    );
    const more = screen.getByRole("button", { name: /afficher plus/i });
    more.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("checkbox", { name: "Item K10" })).toHaveFocus();
    more.focus();
    await user.keyboard("[Space]");
    expect(screen.getByRole("checkbox", { name: "Item U20" })).toHaveFocus();
    expect(screen.queryByRole("button", { name: /afficher plus/i })).not.toBeInTheDocument();
  });

  it("annonce les résultats et accepte les recherches sans accents", async () => {
    const user = userEvent.setup();
    render(
      <CheckboxListSection
        title="Genres"
        items={[
          { id: 1, name: "Réflexion" },
          { id: 2, name: "Action" },
        ]}
        selectedIds={[1]}
        onToggle={vi.fn()}
      />,
    );
    const input = screen.getByPlaceholderText("Chercher");
    const status = screen.getByRole("status");
    await user.type(input, "refl");
    expect(status).toHaveTextContent("1 résultat");
    expect(screen.getByRole("checkbox", { name: "Réflexion" })).toBeVisible();
    await user.type(input, "z");
    expect(status).toHaveTextContent("Aucun résultat");
    await user.keyboard("{Escape}");
    expect(input).toHaveFocus();
    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
  });

  it("search réduit la liste + masque 'Afficher plus'", async () => {
    const user = userEvent.setup();
    render(
      <CheckboxListSection
        title="Genres"
        items={items}
        selectedIds={[]}
        onToggle={() => {}}
        searchPlaceholder="Chercher genre"
      />,
    );
    const input = screen.getByPlaceholderText("Chercher genre") as HTMLInputElement;
    await user.type(input, "item a");
    expect(screen.queryByRole("button", { name: /afficher plus/i })).not.toBeInTheDocument();
  });

  it("search sans match → 'Aucun résultat'", async () => {
    const user = userEvent.setup();
    render(
      <CheckboxListSection title="Genres" items={items} selectedIds={[]} onToggle={() => {}} />,
    );
    await user.type(screen.getByPlaceholderText(/chercher/i), "zzzzzzzz");
    expect(screen.getByText(/aucun résultat/i)).toBeInTheDocument();
  });

  it("click checkbox → onToggle appelé avec l'id", () => {
    const onToggle = vi.fn();
    render(
      <CheckboxListSection
        title="Genres"
        items={[{ id: 42, name: "Action" }]}
        selectedIds={[]}
        onToggle={onToggle}
      />,
    );
    fireEvent.click(screen.getByRole("checkbox"));
    expect(onToggle).toHaveBeenCalledWith(42);
  });

  it("selectedIds.length > 0 → badge count visible", () => {
    render(
      <CheckboxListSection
        title="Genres"
        items={[{ id: 1, name: "Action" }]}
        selectedIds={[1]}
        onToggle={() => {}}
      />,
    );
    expect(screen.getByText("1")).toBeInTheDocument();
  });

  it("item checked → SVG Check rendu", () => {
    const { container } = render(
      <CheckboxListSection
        title="Genres"
        items={[{ id: 1, name: "Action" }]}
        selectedIds={[1]}
        onToggle={() => {}}
      />,
    );
    expect(container.querySelectorAll("svg").length).toBeGreaterThan(0);
  });
});

/**
 * Garde anti-XSS du rendu Markdown des pages légales : le contenu venant
 * désormais de la base (éditable admin), on s'assure que react-markdown
 * échappe le HTML brut (pas de rehype-raw / dangerouslySetInnerHTML).
 */

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { LegalDocument } from "@/components/LegalDocument";

const docWithHtml = {
  slug: "/x",
  title: "Doc",
  description: "d",
  updatedAt: "2026-06-02",
  version: "2026-06-02",
  intro: "",
  sections: [
    {
      id: "s",
      heading: "Section",
      body: "<script>alert('xss')</script><img src=x onerror=alert(1)> texte **gras**",
    },
  ],
};

describe("LegalDocument", () => {
  it("relie le sommaire aux sections et distingue les liens internes des liens externes", () => {
    const doc = {
      ...docWithHtml,
      sections: [
        {
          id: "conditions",
          heading: "Conditions",
          body: "[Contact](/contact) [Source](https://example.org)",
        },
      ],
    };
    render(
      <MemoryRouter>
        <LegalDocument doc={doc} />
      </MemoryRouter>,
    );
    const toggle = screen.getByRole("button", { name: "Sommaire" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const nav = within(screen.getByRole("navigation", { name: "Sommaire" }));
    expect(nav.getByRole("link", { name: /Conditions/ })).toHaveAttribute("href", "#conditions");
    const section = screen
      .getByRole("heading", { name: "Conditions", level: 2 })
      .closest("section");
    expect(section).toHaveAttribute("id", "conditions");
    expect(section).toHaveAttribute("tabindex", "-1");
    expect(section).toHaveAccessibleName("Conditions");
    fireEvent.keyDown(nav.getByRole("link", { name: /Conditions/ }), { key: "Escape" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
    expect(screen.getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/contact");
    expect(screen.getByRole("link", { name: "Source" })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
  });

  it("échappe le HTML brut (aucun <script>/<img> injecté)", () => {
    const { container } = render(
      <MemoryRouter>
        {/* biome-ignore lint/suspicious/noExplicitAny: fixture de test */}
        <LegalDocument doc={docWithHtml as any} />
      </MemoryRouter>,
    );
    // Aucun élément exécutable n'a été créé…
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    // …le HTML est rendu comme texte littéral.
    expect(container.textContent).toContain("<script>alert('xss')</script>");
  });
});

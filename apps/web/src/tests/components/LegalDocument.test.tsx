/**
 * Garde anti-XSS du rendu Markdown des pages légales : le contenu venant
 * désormais de la base (éditable admin), on s'assure que react-markdown
 * échappe le HTML brut (pas de rehype-raw / dangerouslySetInnerHTML).
 */

import { render } from "@testing-library/react";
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

describe("LegalDocument — sécurité du rendu Markdown", () => {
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

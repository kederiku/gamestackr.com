/**
 * Tests RecentlyViewedRow — empty + render avec items + eyebrow.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RecentlyViewedRow } from "@/components/browse/RecentlyViewedRow";
import { withQueryClientAndRouter } from "../../utils";

describe("RecentlyViewedRow", () => {
  it("ne rend rien si liste vide", () => {
    const { container } = render(withQueryClientAndRouter(<RecentlyViewedRow items={[]} />));
    expect(container.firstChild).toBeNull();
  });

  it("rend la row avec un titre + cards quand items présents", () => {
    const items = [
      { slug: "hollow-knight", name: "Hollow Knight", assets: [], viewedAt: "2026-01-01" },
    ];
    render(withQueryClientAndRouter(<RecentlyViewedRow items={items as never} />));
    expect(screen.getByText(/jeux consultés récemment/i)).toBeInTheDocument();
    // Le nom apparaît plusieurs fois (image alt + texte sous la card) — on
    // vérifie juste la présence d'au moins une occurrence.
    expect(screen.getAllByText("Hollow Knight").length).toBeGreaterThan(0);
  });
});

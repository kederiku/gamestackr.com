/**
 * Tests FilterSection — disclosure (`<details>`) + badge count + defaultOpen.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FilterSection } from "@/components/browse/FilterSection";

describe("FilterSection — disclosure", () => {
  it("affiche le badge count quand selectedCount > 0", () => {
    render(
      <FilterSection title="Genres" selectedCount={3}>
        <div>Inner content</div>
      </FilterSection>,
    );
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("pas de badge si selectedCount=0", () => {
    const { container } = render(
      <FilterSection title="Genres">
        <div>Inner</div>
      </FilterSection>,
    );
    expect(container.querySelector(".bg-accent-muted\\/40")).toBeNull();
  });

  it("ouvert par défaut quand defaultOpen=true", () => {
    const { container } = render(
      <FilterSection title="Genres" defaultOpen>
        <div>Visible content</div>
      </FilterSection>,
    );
    expect(container.querySelector("details")?.open).toBe(true);
  });

  it("closed par défaut sans selectedCount → details non-open + pas de badge", () => {
    const { container } = render(
      <FilterSection title="Tags">
        <div>Inner</div>
      </FilterSection>,
    );
    expect(container.querySelector("details")?.open).toBe(false);
    expect(container.querySelector(".bg-accent-muted\\/40")).toBeNull();
  });

  it("selectedCount=0 + defaultOpen=true → open mais pas de badge", () => {
    const { container } = render(
      <FilterSection title="Tags" defaultOpen selectedCount={0}>
        <div>Inner</div>
      </FilterSection>,
    );
    expect(container.querySelector("details")?.open).toBe(true);
    expect(container.querySelector(".bg-accent-muted\\/40")).toBeNull();
  });
});

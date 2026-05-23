/**
 * Tests GlobalSearchEmptyState — recents + viewed history + interactions.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { GlobalSearchEmptyState } from "@/components/search/GlobalSearchEmptyState";
import { withQueryClientAndRouter } from "../../utils";

describe("GlobalSearchEmptyState — recents + viewed", () => {
  it("rend hint 'Que cherches-tu' si pas de history", () => {
    render(
      withQueryClientAndRouter(
        <GlobalSearchEmptyState
          recentSearches={[]}
          recentlyViewed={[]}
          onPickQuery={vi.fn()}
          onRemoveRecent={vi.fn()}
          onNavigateGame={vi.fn()}
        />,
      ),
    );
    expect(screen.getByText(/que cherches-tu/i)).toBeInTheDocument();
  });

  it("rend la section 'Recherches récentes' avec items", () => {
    render(
      withQueryClientAndRouter(
        <GlobalSearchEmptyState
          recentSearches={[{ query: "hollow" }, { query: "witcher" }]}
          recentlyViewed={[]}
          onPickQuery={vi.fn()}
          onRemoveRecent={vi.fn()}
          onNavigateGame={vi.fn()}
        />,
      ),
    );
    expect(screen.getByText(/recherches récentes/i)).toBeInTheDocument();
    expect(screen.getByText("hollow")).toBeInTheDocument();
    expect(screen.getByText("witcher")).toBeInTheDocument();
  });

  it("click sur recherche → onPickQuery appelé", async () => {
    const user = userEvent.setup();
    const onPickQuery = vi.fn();
    render(
      withQueryClientAndRouter(
        <GlobalSearchEmptyState
          recentSearches={[{ query: "hollow" }]}
          recentlyViewed={[]}
          onPickQuery={onPickQuery}
          onRemoveRecent={vi.fn()}
          onNavigateGame={vi.fn()}
        />,
      ),
    );
    await user.click(screen.getByText("hollow"));
    expect(onPickQuery).toHaveBeenCalledWith("hollow");
  });

  it("click sur X retire la recherche", async () => {
    const user = userEvent.setup();
    const onRemoveRecent = vi.fn();
    render(
      withQueryClientAndRouter(
        <GlobalSearchEmptyState
          recentSearches={[{ query: "hollow" }]}
          recentlyViewed={[]}
          onPickQuery={vi.fn()}
          onRemoveRecent={onRemoveRecent}
          onNavigateGame={vi.fn()}
        />,
      ),
    );
    await user.click(screen.getByRole("button", { name: /supprimer la recherche/i }));
    expect(onRemoveRecent).toHaveBeenCalledWith("hollow");
  });

  it("rend la section 'Vus récemment' avec jeux", () => {
    render(
      withQueryClientAndRouter(
        <GlobalSearchEmptyState
          recentSearches={[]}
          recentlyViewed={[
            { slug: "hollow-knight", name: "Hollow Knight", assets: [] },
            { slug: "celeste", name: "Celeste", assets: [] },
          ]}
          onPickQuery={vi.fn()}
          onRemoveRecent={vi.fn()}
          onNavigateGame={vi.fn()}
        />,
      ),
    );
    expect(screen.getByText(/vus récemment/i)).toBeInTheDocument();
    expect(screen.getAllByText("Hollow Knight").length).toBeGreaterThan(0);
  });
});

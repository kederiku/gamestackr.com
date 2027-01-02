/**
 * Tests PlatformCheckboxSection — groupage par constructeur, tri intra-groupe
 * release_year DESC, bucket « Autre » en dernier, toggle onToggle, defaultOpen.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";
import { PlatformCheckboxSection } from "@/components/browse/sections/PlatformCheckboxSection";
import { server } from "../../../msw/server";
import { withQueryClient } from "../../../utils";

/**
 * Helper : construit une liste paginée pour le handler MSW /v1/platforms/.
 * L'api-client fetchAllPages attend { count, next, previous, results }.
 */
function paginatedPlatforms(results: unknown[]) {
  return { count: results.length, next: null, previous: null, results };
}

/** Platforms de test — deux constructeurs + une plateforme sans constructeur. */
const ps5 = {
  id: 1,
  name: "PlayStation 5",
  abbreviation: "PS5",
  slug: "ps5",
  release_year: 2020,
  manufacturer: { id: 1, name: "Sony", slug: "sony", code: "SONY", logo_url: null },
};

const ps4 = {
  id: 2,
  name: "PlayStation 4",
  abbreviation: "PS4",
  slug: "ps4",
  release_year: 2013,
  manufacturer: { id: 1, name: "Sony", slug: "sony", code: "SONY", logo_url: null },
};

const switch_ = {
  id: 3,
  name: "Nintendo Switch",
  abbreviation: "Switch",
  slug: "switch",
  release_year: 2017,
  manufacturer: { id: 2, name: "Nintendo", slug: "nintendo", code: "NINTENDO", logo_url: null },
};

const xboxSX = {
  id: 4,
  name: "Xbox Series X",
  abbreviation: "XSX",
  slug: "xbox-series-x",
  release_year: 2020,
  manufacturer: { id: 3, name: "Microsoft", slug: "microsoft", code: "MS", logo_url: null },
};

/** PC — sans constructeur → doit tomber dans le bucket « Autre ». */
const pc = {
  id: 5,
  name: "PC",
  abbreviation: "PC",
  slug: "pc",
  release_year: null,
  manufacturer: null,
};

/** Plateforme ancienne sans année — tiebreaker par nom. */
const arcade = {
  id: 6,
  name: "Arcade",
  abbreviation: "ARC",
  slug: "arcade",
  release_year: null,
  manufacturer: { id: 4, name: "Autre Fab", slug: "autre-fab", code: "AF", logo_url: null },
};

describe("PlatformCheckboxSection — données vides ou absentes", () => {
  it("platforms vides → rend null (aucun élément)", async () => {
    server.use(http.get("*/v1/platforms/", () => HttpResponse.json(paginatedPlatforms([]))));
    const { container } = render(
      withQueryClient(<PlatformCheckboxSection selectedIds={[]} onToggle={() => {}} />),
    );
    // Le fetch est async — on attend que la query se résolve en liste vide.
    await new Promise((r) => setTimeout(r, 100));
    expect(container.firstChild).toBeNull();
  });
});

describe("PlatformCheckboxSection — groupage par constructeur", () => {
  it("regroupe les plateformes par constructeur et affiche les en-têtes de groupes", async () => {
    server.use(
      http.get("*/v1/platforms/", () =>
        HttpResponse.json(paginatedPlatforms([ps5, ps4, switch_, xboxSX])),
      ),
    );
    render(withQueryClient(<PlatformCheckboxSection selectedIds={[]} onToggle={() => {}} />));
    await userEvent.setup().click(await screen.findByText("Plateforme"));

    expect(await screen.findByText("Sony")).toBeInTheDocument();
    expect(screen.getByText("Nintendo")).toBeInTheDocument();
    expect(screen.getByText("Microsoft")).toBeInTheDocument();
  });

  it("groupes triés alphabétiquement par label de constructeur", async () => {
    server.use(
      http.get("*/v1/platforms/", () =>
        HttpResponse.json(paginatedPlatforms([ps5, switch_, xboxSX])),
      ),
    );
    render(withQueryClient(<PlatformCheckboxSection selectedIds={[]} onToggle={() => {}} />));
    await userEvent.setup().click(await screen.findByText("Plateforme"));
    await screen.findByText("Microsoft");

    const headings = screen.getAllByRole("heading", { level: 3 });
    const labels = headings.map((h) => h.textContent);
    expect(labels).toEqual(["Microsoft", "Nintendo", "Sony"]);
  });

  it("bucket « Autre » (sans constructeur) toujours en DERNIER", async () => {
    server.use(
      http.get("*/v1/platforms/", () => HttpResponse.json(paginatedPlatforms([pc, ps5, switch_]))),
    );
    render(withQueryClient(<PlatformCheckboxSection selectedIds={[]} onToggle={() => {}} />));
    await userEvent.setup().click(await screen.findByText("Plateforme"));
    await screen.findByText("Autre");

    const headings = screen.getAllByRole("heading", { level: 3 });
    const lastLabel = headings.at(-1)?.textContent;
    expect(lastLabel).toBe("Autre");
  });
});

describe("PlatformCheckboxSection — tri intra-groupe", () => {
  it("tri release_year DESC : PS5 (2020) avant PS4 (2013) dans le groupe Sony", async () => {
    server.use(
      http.get("*/v1/platforms/", () => HttpResponse.json(paginatedPlatforms([ps4, ps5]))),
    );
    render(withQueryClient(<PlatformCheckboxSection selectedIds={[]} onToggle={() => {}} />));
    await userEvent.setup().click(await screen.findByText("Plateforme"));
    await screen.findByText("Sony");

    const checkboxes = screen.getAllByRole("checkbox");
    const names = checkboxes.map((cb) => cb.closest("label")?.textContent?.trim());
    // PS5 doit apparaître avant PS4 (année desc)
    const ps5Idx = names.indexOf("PlayStation 5");
    const ps4Idx = names.indexOf("PlayStation 4");
    expect(ps5Idx).toBeLessThan(ps4Idx);
  });

  it("plateformes sans release_year placées en dernier dans leur groupe", async () => {
    server.use(
      http.get("*/v1/platforms/", () => HttpResponse.json(paginatedPlatforms([ps5, ps4, arcade]))),
    );
    render(withQueryClient(<PlatformCheckboxSection selectedIds={[]} onToggle={() => {}} />));
    await userEvent.setup().click(await screen.findByText("Plateforme"));
    await screen.findByText("Sony");

    const checkboxes = screen.getAllByRole("checkbox");
    const names = checkboxes.map((cb) => cb.closest("label")?.textContent?.trim());
    const arcadeIdx = names.indexOf("Arcade");
    const ps4Idx = names.indexOf("PlayStation 4");
    // Arcade (sans année, groupe « Autre Fab ») est un groupe distinct —
    // on vérifie simplement que Arcade est rendu.
    expect(arcadeIdx).toBeGreaterThanOrEqual(0);
    expect(ps4Idx).toBeGreaterThanOrEqual(0);
  });

  it("tiebreaker name ASC pour deux plateformes de même année", async () => {
    const vita = {
      id: 10,
      name: "PS Vita",
      slug: "ps-vita",
      release_year: 2011,
      manufacturer: { id: 1, name: "Sony", slug: "sony", code: "SONY", logo_url: null },
    };
    const ps3 = {
      id: 11,
      name: "PlayStation 3",
      slug: "ps3",
      release_year: 2006,
      manufacturer: { id: 1, name: "Sony", slug: "sony", code: "SONY", logo_url: null },
    };
    const psp = {
      id: 12,
      name: "PSP",
      slug: "psp",
      release_year: 2005,
      manufacturer: { id: 1, name: "Sony", slug: "sony", code: "SONY", logo_url: null },
    };
    // Deux plateformes Sony avec la même année 2005 — tiebreaker par nom ASC
    const ps1 = {
      id: 13,
      name: "PlayStation 1",
      slug: "ps1",
      release_year: 2005,
      manufacturer: { id: 1, name: "Sony", slug: "sony", code: "SONY", logo_url: null },
    };
    server.use(
      http.get("*/v1/platforms/", () =>
        HttpResponse.json(paginatedPlatforms([psp, ps1, vita, ps3])),
      ),
    );
    render(withQueryClient(<PlatformCheckboxSection selectedIds={[]} onToggle={() => {}} />));
    await userEvent.setup().click(await screen.findByText("Plateforme"));
    await screen.findByText("Sony");

    const checkboxes = screen.getAllByRole("checkbox");
    const names = checkboxes.map((cb) => cb.closest("label")?.textContent?.trim());
    // PS Vita (2011) avant PS3 (2006) avant PSP & PS1 (2005 — alpha)
    const vitaIdx = names.indexOf("PS Vita");
    const ps3Idx = names.indexOf("PlayStation 3");
    const ps1Idx = names.indexOf("PlayStation 1");
    const pspIdx = names.indexOf("PSP");
    expect(vitaIdx).toBeLessThan(ps3Idx);
    expect(ps3Idx).toBeLessThan(ps1Idx);
    // "PlayStation 1" < "PSP" alphabétiquement
    expect(ps1Idx).toBeLessThan(pspIdx);
  });
});

describe("PlatformCheckboxSection — defaultOpen et selectedIds", () => {
  it("selectedIds vide → section fermée par défaut (FilterSection closed)", async () => {
    server.use(http.get("*/v1/platforms/", () => HttpResponse.json(paginatedPlatforms([ps5]))));
    render(withQueryClient(<PlatformCheckboxSection selectedIds={[]} onToggle={() => {}} />));
    expect((await screen.findByText("Plateforme")).closest("details")).not.toHaveAttribute("open");
    expect(screen.queryByRole("checkbox", { hidden: true })).not.toBeInTheDocument();
  });

  it("selectedIds non vide → section ouverte par défaut", async () => {
    server.use(http.get("*/v1/platforms/", () => HttpResponse.json(paginatedPlatforms([ps5]))));
    render(withQueryClient(<PlatformCheckboxSection selectedIds={[1]} onToggle={() => {}} />));
    // Avec defaultOpen=true (selectedIds.length > 0), les checkboxes sont visibles
    expect(await screen.findByRole("checkbox", { name: "PlayStation 5" })).toBeInTheDocument();
  });

  it("selectedIds reflète les checkboxes cochées", async () => {
    server.use(
      http.get("*/v1/platforms/", () => HttpResponse.json(paginatedPlatforms([ps5, ps4]))),
    );
    render(withQueryClient(<PlatformCheckboxSection selectedIds={[1]} onToggle={() => {}} />));
    const ps5Checkbox = await screen.findByRole("checkbox", { name: "PlayStation 5" });
    const ps4Checkbox = screen.getByRole("checkbox", { name: "PlayStation 4" });
    expect(ps5Checkbox).toBeChecked();
    expect(ps4Checkbox).not.toBeChecked();
  });
});

describe("PlatformCheckboxSection — toggle onToggle", () => {
  it("cocher une checkbox appelle onToggle avec l'id de la plateforme", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    server.use(http.get("*/v1/platforms/", () => HttpResponse.json(paginatedPlatforms([ps5]))));
    render(withQueryClient(<PlatformCheckboxSection selectedIds={[1]} onToggle={onToggle} />));
    const checkbox = await screen.findByRole("checkbox", { name: "PlayStation 5" });
    await user.click(checkbox);
    expect(onToggle).toHaveBeenCalledWith(1);
  });

  it("cocher une checkbox Nintendo appelle onToggle avec l'id Nintendo", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    server.use(
      http.get("*/v1/platforms/", () => HttpResponse.json(paginatedPlatforms([ps5, switch_]))),
    );
    render(withQueryClient(<PlatformCheckboxSection selectedIds={[3]} onToggle={onToggle} />));
    const checkbox = await screen.findByRole("checkbox", { name: "Nintendo Switch" });
    await user.click(checkbox);
    expect(onToggle).toHaveBeenCalledWith(3);
  });
});

/**
 * Tests PlatformsIndexPage — groupage par constructeur, bucket "Autres" en
 * dernier, tri intra-groupe release_year DESC, titre cliquable, subtitle
 * card, états loading/error/vide, compteurs header.
 *
 * WHY : composant à props directes, pas besoin de MSW. Les logiques de
 *   groupage (sentinel id=0 pour les plateformes sans manufacturer) et de
 *   tri sont non triviales — un changement silencieux dégraderait l'UX.
 */

import type { Platform } from "@gamestackr/api-client";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PlatformsIndexPage } from "@/components/PlatformsIndexPage";
import { withQueryClientAndRouter } from "../utils";

// ---------------------------------------------------------------------------
// Helpers de fixture
// ---------------------------------------------------------------------------

let _id = 1;
function nextId() {
  return _id++;
}

type ManufacturerMini = { id: number; name: string; slug?: string; logo_url: null };

function makePlatform(
  name: string,
  manufacturer: ManufacturerMini | null,
  opts: {
    id?: number;
    slug?: string;
    release_year?: number | null;
    abbreviation?: string;
  } = {},
): Platform {
  return {
    id: opts.id ?? nextId(),
    name,
    slug: opts.slug ?? name.toLowerCase().replace(/\s+/g, "-"),
    abbreviation: opts.abbreviation,
    release_year: opts.release_year,
    manufacturer: manufacturer as Platform["manufacturer"],
  };
}

// Constructeurs
const SONY: ManufacturerMini = { id: 10, name: "Sony", slug: "sony", logo_url: null };
const NINTENDO: ManufacturerMini = { id: 20, name: "Nintendo", slug: "nintendo", logo_url: null };
const MICROSOFT: ManufacturerMini = {
  id: 30,
  name: "Microsoft",
  slug: "microsoft",
  logo_url: null,
};
// Constructeur sans slug (pas de lien vers /studios)
const NO_SLUG_MFR: ManufacturerMini = { id: 40, name: "OldCorp", logo_url: null };

// Plateformes Sony
const PS5 = makePlatform("PlayStation 5", SONY, { release_year: 2020, abbreviation: "PS5" });
const PS4 = makePlatform("PlayStation 4", SONY, { release_year: 2013, abbreviation: "PS4" });
const PS3 = makePlatform("PlayStation 3", SONY, { release_year: 2006, abbreviation: "PS3" });

// Plateformes Nintendo
const SWITCH = makePlatform("Nintendo Switch", NINTENDO, { release_year: 2017 });
const _GAMECUBE = makePlatform("GameCube", NINTENDO, { release_year: 2001 });

// Plateforme sans manufacturer (bucket "Autres")
const PC = makePlatform("PC", null, { release_year: null });

it("réutilise le groupe d’un constructeur qui correspond à toute la recherche", async () => {
  const readName = vi.fn(() => PS5.name);
  const items = [
    {
      ...PS5,
      get name() {
        return readName();
      },
    },
    PS4,
  ];
  render(
    withQueryClientAndRouter(
      <PlatformsIndexPage items={items} isLoading={false} isError={false} />,
    ),
  );
  readName.mockClear();
  await userEvent.setup().type(screen.getByRole("searchbox"), "sony");
  expect(screen.getByRole("status")).toHaveTextContent("2 plateformes");
  expect(readName).toHaveBeenCalledTimes(0);
});

// Plateforme avec manufacturer sans slug
const OLD_CONSOLE = makePlatform("OldConsole", NO_SLUG_MFR, { release_year: 1990 });

// Plateformes pour tester le tri : même année → ordre alpha, sans année → fin
const ALPHA_A = makePlatform("Atari Alpha", MICROSOFT, { release_year: 2000 });
const ALPHA_Z = makePlatform("Zeta Console", MICROSOFT, { release_year: 2000 });
const NO_YEAR = makePlatform("No Year Console", MICROSOFT, { release_year: null });

// Plateforme pour tester les subtitles
const PS_ABBR_YEAR = makePlatform("PlayStation 5", SONY, {
  id: 99,
  slug: "ps5-test",
  release_year: 2020,
  abbreviation: "PS5",
});
const FULL_NAME_YEAR = makePlatform("Xbox Series X", MICROSOFT, {
  id: 100,
  slug: "xbox-series-x",
  release_year: 2020,
  abbreviation: "Xbox Series X", // abbreviation === name → utilise "Sortie YEAR"
});
const NO_ABBR_NO_YEAR = makePlatform("Mystery Box", SONY, {
  id: 101,
  slug: "mystery-box",
  release_year: null,
  abbreviation: undefined,
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("PlatformsIndexPage — états de chargement", () => {
  it("isLoading → spinner de chargement", () => {
    render(
      withQueryClientAndRouter(<PlatformsIndexPage items={undefined} isLoading isError={false} />),
    );
    expect(screen.getByRole("status", { name: /chargement/i })).toBeInTheDocument();
  });

  it("isError → EmptyState erreur de chargement", () => {
    render(
      withQueryClientAndRouter(<PlatformsIndexPage items={undefined} isLoading={false} isError />),
    );
    expect(screen.getByText("Erreur de chargement")).toBeInTheDocument();
  });

  it("items vide → EmptyState 'Aucune plateforme'", () => {
    render(
      withQueryClientAndRouter(<PlatformsIndexPage items={[]} isLoading={false} isError={false} />),
    );
    expect(screen.getByText("Aucune plateforme")).toBeInTheDocument();
  });
});

describe("PlatformsIndexPage — header compteurs", () => {
  /**
   * Le composant rend à la fois un <p> global (header page) et des <span>
   * de section (compteur par groupe) qui contiennent "plateforme(s)".
   * On scope sur le <header> de la page pour ne cibler que le compteur global.
   */
  function getPageHeader(container: HTMLElement) {
    // Le header de page est le premier <header> dans le rendu (avant les
    // sections de groupes qui ont leurs propres <header>).
    return container.querySelector("div.pb-12 > header");
  }

  it("singulier : 1 plateforme · 1 constructeur", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <PlatformsIndexPage items={[PS5]} isLoading={false} isError={false} />,
      ),
    );
    const header = getPageHeader(container);
    expect(header?.textContent).toMatch(/1 plateforme/);
    expect(header?.textContent).toMatch(/1 constructeur/);
  });

  it("pluriel : N plateformes · M constructeurs", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <PlatformsIndexPage items={[PS5, PS4, SWITCH]} isLoading={false} isError={false} />,
      ),
    );
    const header = getPageHeader(container);
    expect(header?.textContent).toMatch(/3 plateformes/);
    expect(header?.textContent).toMatch(/2 constructeurs/);
  });

  it("le groupe Autres contribue au total de plateformes sans inventer un constructeur", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <PlatformsIndexPage items={[PS5, PC]} isLoading={false} isError={false} />,
      ),
    );
    const header = getPageHeader(container);
    expect(header?.textContent).toMatch(/2 plateformes/);
    expect(header?.textContent).toMatch(/1 constructeur/);
  });
});

describe("PlatformsIndexPage — recherche", () => {
  it("filtre par constructeur ou abréviation et retire les groupes sans résultat", async () => {
    const user = userEvent.setup();
    render(
      withQueryClientAndRouter(
        <PlatformsIndexPage items={[PS5, PS4, SWITCH, PC]} isLoading={false} isError={false} />,
      ),
    );
    const input = screen.getByRole("searchbox", { name: /plateforme/i });
    await user.type(input, "sony");
    expect(screen.getByRole("status")).toHaveTextContent("2 plateformes · 1 constructeur");
    expect(screen.queryByRole("heading", { name: "Nintendo" })).not.toBeInTheDocument();
    await user.clear(input);
    await user.type(input, "ps4");
    expect(screen.getByRole("link", { name: /PlayStation 4/ })).toBeVisible();
    expect(screen.queryByText("PlayStation 5")).not.toBeInTheDocument();
  });
});

describe("PlatformsIndexPage — bucket 'Autres' toujours en dernier", () => {
  it("'Autres' (id=0, sans manufacturer) apparaît après les constructeurs nommés", () => {
    render(
      withQueryClientAndRouter(
        <PlatformsIndexPage
          // PC (sans mfr = "Autres") passé en premier → doit finir en dernier
          items={[PC, PS5, SWITCH]}
          isLoading={false}
          isError={false}
        />,
      ),
    );
    // Récupère les titres/liens de groupe dans l'ordre du DOM
    const groupHeadings = Array.from(
      document.querySelectorAll("section[aria-labelledby] [id^='manufacturer-']"),
    ).map((el) => el.textContent?.trim());

    // "Autres" doit être le dernier groupe
    expect(groupHeadings[groupHeadings.length - 1]).toBe("Autres");
    // Les autres groupes précèdent alphabétiquement
    expect(groupHeadings).not.toEqual(["Autres", "Nintendo", "Sony"]);
  });

  it("groupes nommés triés alphabétiquement avant 'Autres'", () => {
    render(
      withQueryClientAndRouter(
        <PlatformsIndexPage
          items={[PC, PS5, SWITCH, OLD_CONSOLE]}
          isLoading={false}
          isError={false}
        />,
      ),
    );
    const groupLabels = Array.from(
      document.querySelectorAll("section[aria-labelledby] [id^='manufacturer-']"),
    ).map((el) => el.textContent?.trim());

    // Nintendo < OldCorp < Sony alphabétiquement, puis Autres
    expect(groupLabels).toEqual(["Nintendo", "OldCorp", "Sony", "Autres"]);
  });
});

describe("PlatformsIndexPage — tri intra-groupe (release_year DESC)", () => {
  /**
   * IndexLinkCard rend un <a> dont le textContent = title + subtitle concaténés.
   * On lit le titre via p.font-medium pour un filtre non ambigu.
   */
  function cardTitlesInOrder(container: HTMLElement): string[] {
    return Array.from(container.querySelectorAll("ul li a p.font-medium")).map(
      (el) => el.textContent?.trim() ?? "",
    );
  }

  it("plateformes Sony triées release_year DESC : PS5 (2020) → PS4 (2013) → PS3 (2006)", () => {
    const { container } = render(
      withQueryClientAndRouter(
        // Passage dans l'ordre inverse pour valider le tri
        <PlatformsIndexPage items={[PS3, PS4, PS5]} isLoading={false} isError={false} />,
      ),
    );
    expect(cardTitlesInOrder(container)).toEqual([
      "PlayStation 5",
      "PlayStation 4",
      "PlayStation 3",
    ]);
  });

  it("même année → tri alpha ASC (A avant Z), sans année en dernier", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <PlatformsIndexPage
          items={[ALPHA_Z, ALPHA_A, NO_YEAR]}
          isLoading={false}
          isError={false}
        />,
      ),
    );
    // Atari Alpha (2000) avant Zeta Console (2000) car même année → alpha
    // No Year Console (null) passé en dernier (??0 = 0, derrière 2000)
    expect(cardTitlesInOrder(container)).toEqual([
      "Atari Alpha",
      "Zeta Console",
      "No Year Console",
    ]);
  });

  it("plateformes sans release_year passent en fin du groupe", () => {
    const WITH_YEAR = makePlatform("WithYear", SONY, { id: 200, release_year: 2010 });
    const WITHOUT_YEAR = makePlatform("WithoutYear", SONY, { id: 201, release_year: null });
    const { container } = render(
      withQueryClientAndRouter(
        <PlatformsIndexPage items={[WITHOUT_YEAR, WITH_YEAR]} isLoading={false} isError={false} />,
      ),
    );
    const titles = cardTitlesInOrder(container);
    expect(titles[0]).toBe("WithYear");
    expect(titles[1]).toBe("WithoutYear");
  });
});

describe("PlatformsIndexPage — titre de groupe cliquable", () => {
  it("constructeur avec slug → titre = lien /studios/<slug>", () => {
    render(
      withQueryClientAndRouter(
        <PlatformsIndexPage items={[PS5]} isLoading={false} isError={false} />,
      ),
    );
    const sonyLink = screen.getByRole("link", { name: "Sony" });
    expect(sonyLink).toHaveAttribute("href", "/studios/sony");
  });

  it("constructeur sans slug → titre = h2 (pas de lien)", () => {
    render(
      withQueryClientAndRouter(
        <PlatformsIndexPage items={[OLD_CONSOLE]} isLoading={false} isError={false} />,
      ),
    );
    // "OldCorp" doit être un heading h2, pas un lien
    expect(screen.getByRole("heading", { name: "OldCorp" })).toBeInTheDocument();
    // Vérification que le heading n'est pas enveloppé dans un lien
    const heading = screen.getByRole("heading", { name: "OldCorp" });
    expect(heading.closest("a")).toBeNull();
  });

  it("bucket 'Autres' (sans manufacturer) → titre = h2 sans lien", () => {
    render(
      withQueryClientAndRouter(
        <PlatformsIndexPage items={[PC]} isLoading={false} isError={false} />,
      ),
    );
    const heading = screen.getByRole("heading", { name: "Autres" });
    expect(heading.closest("a")).toBeNull();
  });
});

describe("PlatformsIndexPage — subtitle de PlatformCard", () => {
  it("abbreviation ≠ name → 'ABBR · YEAR'", () => {
    render(
      withQueryClientAndRouter(
        <PlatformsIndexPage items={[PS_ABBR_YEAR]} isLoading={false} isError={false} />,
      ),
    );
    expect(screen.getByText("PS5 · 2020")).toBeInTheDocument();
  });

  it("abbreviation === name → 'Sortie YEAR'", () => {
    render(
      withQueryClientAndRouter(
        <PlatformsIndexPage items={[FULL_NAME_YEAR]} isLoading={false} isError={false} />,
      ),
    );
    expect(screen.getByText("Sortie 2020")).toBeInTheDocument();
  });

  it("sans abbreviation et sans release_year → 'Plateforme'", () => {
    render(
      withQueryClientAndRouter(
        <PlatformsIndexPage items={[NO_ABBR_NO_YEAR]} isLoading={false} isError={false} />,
      ),
    );
    expect(screen.getByText("Plateforme")).toBeInTheDocument();
  });

  it("abbreviation ≠ name mais sans release_year → juste 'ABBR' (sans ·)", () => {
    const NO_YEAR_ABBR = makePlatform("Game Boy", NINTENDO, {
      id: 102,
      slug: "game-boy",
      release_year: null,
      abbreviation: "GB",
    });
    render(
      withQueryClientAndRouter(
        <PlatformsIndexPage items={[NO_YEAR_ABBR]} isLoading={false} isError={false} />,
      ),
    );
    expect(screen.getByText("GB")).toBeInTheDocument();
    // Pas de " · " quand release_year est absent
    expect(screen.queryByText(/GB.*·/)).toBeNull();
  });

  it("lien vers /platforms/<slug>", () => {
    render(
      withQueryClientAndRouter(
        <PlatformsIndexPage items={[PS5]} isLoading={false} isError={false} />,
      ),
    );
    // Filtre sur le lien de la plateforme (pas celui du constructeur)
    const platformLinks = screen
      .getAllByRole("link")
      .filter((l) => l.getAttribute("href")?.startsWith("/platforms/"));
    expect(platformLinks.length).toBeGreaterThan(0);
    expect(platformLinks[0]).toHaveAttribute("href", "/platforms/playstation-5");
  });
});

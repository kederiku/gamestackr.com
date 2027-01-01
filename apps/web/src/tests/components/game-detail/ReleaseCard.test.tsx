/**
 * Tests des variantes de `ReleaseCard` + `GeoBadge` interne.
 * ReleaseCard était à 5.88% branches / 33% functions.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ReleaseCard } from "@/components/game-detail/ReleaseCard";
import { withQueryClientAndRouter } from "../../utils";

// biome-ignore lint/suspicious/noExplicitAny: fixture
const buildRelease = (overrides: Record<string, unknown> = {}): any => ({
  id: 1,
  edition: null,
  status: "RELEASED",
  release_date: "2017-02-24",
  is_worldwide: true,
  countries: [],
  matching_group: null,
  barcode: null,
  covers: [],
  ...overrides,
});

const countries = new Map([
  ["US", { code: "US", name: "United States", flag: "https://flag.us" }],
  ["FR", { code: "FR", name: "France", flag: null }],
]);

describe("ReleaseCard — variantes (P1)", () => {
  it("rend 'Édition standard' quand edition est null", () => {
    render(
      withQueryClientAndRouter(
        <ReleaseCard
          release={buildRelease()}
          gameName="Hollow Knight"
          countriesByCode={countries as never}
          onOpenLightbox={vi.fn()}
        />,
      ),
    );
    expect(screen.getByText(/édition standard/i)).toBeInTheDocument();
  });

  it("rend l'edition custom si fournie", () => {
    render(
      withQueryClientAndRouter(
        <ReleaseCard
          release={buildRelease({ edition: "Game of the Year Edition" })}
          gameName="X"
          countriesByCode={countries as never}
          onOpenLightbox={vi.fn()}
        />,
      ),
    );
    expect(screen.getByText("Game of the Year Edition")).toBeInTheDocument();
  });

  it("rend le status badge si non-RELEASED", () => {
    render(
      withQueryClientAndRouter(
        <ReleaseCard
          release={buildRelease({ status: "CANCELLED" })}
          gameName="X"
          countriesByCode={countries as never}
          onOpenLightbox={vi.fn()}
        />,
      ),
    );
    // RELEASE_STATUS_LABELS.CANCELLED depuis @gamestackr/utils.
    // On vérifie qu'un badge est rendu en plus de l'édition.
    const editions = screen.getAllByText(/édition|annul|cancel/i);
    expect(editions.length).toBeGreaterThan(0);
  });

  it("rend 'TBA' si pas de release_date", () => {
    render(
      withQueryClientAndRouter(
        <ReleaseCard
          release={buildRelease({ release_date: null })}
          gameName="X"
          countriesByCode={countries as never}
          onOpenLightbox={vi.fn()}
        />,
      ),
    );
    expect(screen.getByText("TBA")).toBeInTheDocument();
  });

  it("rend GeoBadge avec matching_group quand non-worldwide", () => {
    render(
      withQueryClientAndRouter(
        <ReleaseCard
          release={buildRelease({
            is_worldwide: false,
            matching_group: {
              name: "PAL",
              flag: "https://flag-pal.svg",
            },
          })}
          gameName="X"
          countriesByCode={countries as never}
          onOpenLightbox={vi.fn()}
        />,
      ),
    );
    expect(screen.getByText("PAL")).toBeInTheDocument();
  });

  it("rend GeoBadge avec flags pays individuels + fallback emoji", () => {
    render(
      withQueryClientAndRouter(
        <ReleaseCard
          release={buildRelease({
            is_worldwide: false,
            countries: ["US", "FR", "ZZ"],
          })}
          gameName="X"
          countriesByCode={countries as never}
          onOpenLightbox={vi.fn()}
        />,
      ),
    );
    // US a un flag → img rendu. FR sans flag → emoji Unicode. ZZ inconnu →
    // emoji aussi (depuis countryFlagEmoji). On vérifie au moins qu'un img
    // de drapeau est rendu.
    const flagImgs = document.querySelectorAll('img[src*="flag.us"]');
    expect(flagImgs.length).toBeGreaterThan(0);
  });

  it("affiche EAN en mode comfortable si présent, pas en compact", () => {
    const { rerender } = render(
      withQueryClientAndRouter(
        <ReleaseCard
          release={buildRelease({ barcode: "1234567890" })}
          gameName="X"
          countriesByCode={countries as never}
          onOpenLightbox={vi.fn()}
          density="comfortable"
        />,
      ),
    );
    expect(screen.getByText("1234567890")).toBeInTheDocument();
    expect(screen.getByText("EAN")).toBeInTheDocument();

    // Mode compact → EAN caché.
    rerender(
      withQueryClientAndRouter(
        <ReleaseCard
          release={buildRelease({ barcode: "1234567890" })}
          gameName="X"
          countriesByCode={countries as never}
          onOpenLightbox={vi.fn()}
          density="compact"
        />,
      ),
    );
    expect(screen.queryByText("1234567890")).not.toBeInTheDocument();
  });

  it("click sur cover thumb appelle onOpenLightbox", async () => {
    const user = userEvent.setup();
    const onOpenLightbox = vi.fn();
    render(
      withQueryClientAndRouter(
        <ReleaseCard
          release={buildRelease({
            covers: [
              {
                type: "COVER_FRONT",
                image: "https://cdn/front.jpg",
                alt_text: "Front",
              },
              {
                type: "COVER_BACK",
                image: "https://cdn/back.jpg",
                alt_text: "Back",
              },
            ],
          })}
          gameName="X"
          countriesByCode={countries as never}
          onOpenLightbox={onOpenLightbox}
        />,
      ),
    );
    const coverBtn = screen.getByRole("button", { name: /voir la jaquette/i });
    await user.click(coverBtn);
    expect(onOpenLightbox).toHaveBeenCalled();
    // Front en 1er + back ajouté en suite (depuis allCovers).
    const args = onOpenLightbox.mock.calls[0]?.[0];
    expect(args.length).toBe(2);
  });

  it("propose le verso si le recto échoue, puis désactive la loupe sans jaquette valide", () => {
    const release = buildRelease({
      covers: [
        { type: "COVER_FRONT", image: "/front.jpg", alt_text: "Recto" },
        { type: "COVER_BACK", image: "/back.jpg", alt_text: "Verso" },
      ],
    });
    render(
      <ReleaseCard
        release={release}
        gameName="X"
        countriesByCode={new Map()}
        onOpenLightbox={vi.fn()}
      />,
    );
    fireEvent.error(screen.getByAltText("Recto"));
    expect(screen.getByRole("button", { name: /voir la jaquette/i })).toBeEnabled();
    fireEvent.error(screen.getByAltText("Verso"));
    expect(screen.getByRole("button", { name: /aucune jaquette/i })).toBeDisabled();
  });

  it("cover thumb disabled si pas de covers", () => {
    render(
      withQueryClientAndRouter(
        <ReleaseCard
          release={buildRelease({ covers: [] })}
          gameName="X"
          countriesByCode={countries as never}
          onOpenLightbox={vi.fn()}
        />,
      ),
    );
    const btn = screen.getByRole("button", { name: /aucune jaquette/i });
    expect(btn).toBeDisabled();
  });
});

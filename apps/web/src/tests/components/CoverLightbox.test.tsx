/**
 * Tests P1 du `CoverLightbox` — clavier + focus management (a11y dynamique).
 *
 * Le composant a un focus trap + focus return + Escape + ArrowKeys
 * implémentés (cf. CoverLightbox.tsx l.41-115). Ce fichier teste
 * EXPLICITEMENT ces comportements pour qu'une régression future soit
 * attrapée par CI.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { CoverLightbox, type LightboxCover } from "@/components/CoverLightbox";

const covers: LightboxCover[] = [
  { url: "https://example.com/front.jpg", type: "COVER_FRONT", alt: "Recto" },
  { url: "https://example.com/back.jpg", type: "COVER_BACK", alt: "Verso" },
  { url: "https://example.com/disc.jpg", type: "COVER_DISC", alt: "Disque" },
];

/**
 * Wrapper de test : un bouton "Ouvrir" qui déclenche le lightbox. Permet
 * de vérifier le focus return : capture l'élément focused au moment de
 * l'ouverture, vérifie qu'il récupère le focus au close.
 */
function LightboxHarness({ initialIndex = 0 }: { initialIndex?: number }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={triggerRef} type="button" onClick={() => setOpen(true)}>
        Ouvrir lightbox
      </button>
      <CoverLightbox
        covers={covers}
        initialIndex={initialIndex}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

describe("CoverLightbox — clavier + focus (P1)", () => {
  it("annonce la jaquette affichée et préserve les raccourcis du navigateur", async () => {
    const user = userEvent.setup();
    render(<CoverLightbox covers={covers} open onClose={vi.fn()} />);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAccessibleDescription("Recto (1/3)");
    expect(screen.getByText("Recto (1/3)")).toHaveAttribute("aria-live", "polite");
    await user.keyboard("{Alt>}{ArrowLeft}{/Alt}");
    expect(dialog).toHaveAccessibleDescription("Recto (1/3)");
    await user.keyboard("{ArrowRight}");
    expect(dialog).toHaveAccessibleDescription("Verso (2/3)");
  });

  it("conserve un bouton de fermeture si la liste des jaquettes raccourcit", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <CoverLightbox covers={covers} initialIndex={2} open onClose={onClose} />,
    );
    rerender(<CoverLightbox covers={covers.slice(0, 1)} open onClose={onClose} />);
    expect(screen.getByRole("button", { name: "Fermer" })).toHaveFocus();
    expect(screen.getByAltText("Recto")).toBeInTheDocument();
  });

  it("libère le clavier dès la fermeture, y compris pendant l’animation de sortie", async () => {
    const user = userEvent.setup();
    render(<LightboxHarness />);
    const trigger = screen.getByRole("button", { name: /ouvrir lightbox/i });
    await user.click(trigger);
    await user.keyboard("{Escape}");
    expect(trigger).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.queryByText("Verso (2/3)")).not.toBeInTheDocument();
  });

  it("ArrowRight navigue vers le cover suivant (label change)", async () => {
    const user = userEvent.setup();
    render(<LightboxHarness />);
    await user.click(screen.getByRole("button", { name: /ouvrir lightbox/i }));

    // Au mount, cover 0 = COVER_FRONT → label "Recto (1/3)".
    await screen.findByText(/Recto \(1\/3\)/);

    await user.keyboard("{ArrowRight}");
    await waitFor(() => expect(screen.getByText(/Verso \(2\/3\)/)).toBeInTheDocument());

    await user.keyboard("{ArrowRight}");
    await waitFor(() => expect(screen.getByText(/Disque \(3\/3\)/)).toBeInTheDocument());

    // Boucle : ArrowRight depuis le dernier → revient au premier.
    await user.keyboard("{ArrowRight}");
    await waitFor(() => expect(screen.getByText(/Recto \(1\/3\)/)).toBeInTheDocument());
  });

  it("ArrowLeft navigue vers le cover précédent", async () => {
    const user = userEvent.setup();
    render(<LightboxHarness initialIndex={1} />);
    await user.click(screen.getByRole("button", { name: /ouvrir lightbox/i }));

    await screen.findByText(/Verso \(2\/3\)/);
    await user.keyboard("{ArrowLeft}");
    await waitFor(() => expect(screen.getByText(/Recto \(1\/3\)/)).toBeInTheDocument());

    // Boucle : ArrowLeft depuis le premier → va au dernier.
    await user.keyboard("{ArrowLeft}");
    await waitFor(() => expect(screen.getByText(/Disque \(3\/3\)/)).toBeInTheDocument());
  });

  it("Escape ferme le lightbox et restaure le focus au déclencheur", async () => {
    const user = userEvent.setup();
    render(<LightboxHarness />);
    const trigger = screen.getByRole("button", { name: /ouvrir lightbox/i });
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    await user.click(trigger);
    await screen.findByRole("dialog", { name: /visualisation des jaquettes/i });
    // Attendre le focus initial dans le dialog (bouton fermer) — Escape bubble
    // alors jusqu'au listener du conteneur (useFocusTrap).
    await waitFor(() => expect(screen.getByRole("button", { name: /fermer/i })).toHaveFocus());

    await user.keyboard("{Escape}");

    // Lightbox démontée.
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: /visualisation des jaquettes/i }),
      ).not.toBeInTheDocument(),
    );
    // Focus revenu au trigger.
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it("ne rend rien si covers vides", () => {
    render(<CoverLightbox covers={[]} open={true} onClose={() => {}} />);
    expect(
      screen.queryByRole("dialog", { name: /visualisation des jaquettes/i }),
    ).not.toBeInTheDocument();
  });

  it("verrouille le scroll du body à l'ouverture, le restaure à la fermeture", async () => {
    const user = userEvent.setup();
    render(<LightboxHarness />);
    expect(document.body.style.overflow).not.toBe("hidden");
    await user.click(screen.getByRole("button", { name: /ouvrir lightbox/i }));
    await screen.findByRole("dialog", { name: /visualisation des jaquettes/i });
    expect(document.body.style.overflow).toBe("hidden");
    // Attendre le focus initial pour que Escape bubble jusqu'au conteneur.
    await waitFor(() => expect(screen.getByRole("button", { name: /fermer/i })).toHaveFocus());
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: /visualisation des jaquettes/i }),
      ).not.toBeInTheDocument(),
    );
    expect(document.body.style.overflow).not.toBe("hidden");
  });
});

// ---------------------------------------------------------------------------
// CoverLightbox — interactions étendues (zoom, backdrop, prev/next buttons)
// ---------------------------------------------------------------------------

describe("CoverLightbox — interactions étendues", () => {
  const extCovers: LightboxCover[] = [
    { url: "https://cdn/front.jpg", type: "COVER_FRONT", alt: "Recto" },
    { url: "https://cdn/back.jpg", type: "COVER_BACK", alt: "Verso" },
  ];

  it("click sur backdrop ferme via onClose", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<CoverLightbox covers={extCovers} open={true} onClose={onClose} />);
    const dialog = await screen.findByRole("dialog");
    await user.click(dialog);
    expect(onClose).toHaveBeenCalled();
  });

  it("click sur image bascule zoom (scale 1 → 1.6)", async () => {
    const user = userEvent.setup();
    render(<CoverLightbox covers={extCovers} open={true} onClose={vi.fn()} />);
    const img = screen.getByAltText(/recto/i);
    const zoom = screen.getByRole("button", { name: /agrandir la jaquette/i });
    await user.click(img);
    expect(zoom).toHaveAttribute("aria-pressed", "true");
    zoom.focus();
    await user.keyboard("{Enter}");
    expect(zoom).toHaveAttribute("aria-pressed", "false");
  });

  it("boutons prev/next visibles avec multiple covers", () => {
    render(<CoverLightbox covers={extCovers} open={true} onClose={vi.fn()} />);
    expect(screen.getByRole("button", { name: /jaquette précédente/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /jaquette suivante/i })).toBeInTheDocument();
  });

  it("click sur next bouton avance le cover", async () => {
    const user = userEvent.setup();
    render(<CoverLightbox covers={extCovers} open={true} onClose={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /jaquette suivante/i }));
    await waitFor(() => expect(screen.getByText(/verso/i)).toBeInTheDocument());
  });

  it("click sur prev bouton recule le cover", async () => {
    const user = userEvent.setup();
    render(<CoverLightbox covers={extCovers} initialIndex={1} open={true} onClose={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /jaquette précédente/i }));
    await waitFor(() => expect(screen.getByText(/recto/i)).toBeInTheDocument());
  });

  it("pas de prev/next avec un seul cover", () => {
    render(
      <CoverLightbox covers={[extCovers[0] as LightboxCover]} open={true} onClose={vi.fn()} />,
    );
    expect(screen.queryByRole("button", { name: /jaquette précédente/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /jaquette suivante/i })).not.toBeInTheDocument();
  });
});

it("garde la navigation disponible quand une image ne se charge pas", async () => {
  const user = userEvent.setup();
  render(
    <CoverLightbox
      covers={[
        { url: "/first", type: "COVER_FRONT", alt: "Première" },
        { url: "/next", type: "COVER_BACK", alt: "Seconde" },
      ]}
      open
      onClose={vi.fn()}
    />,
  );
  fireEvent.error(screen.getByAltText("Première"));
  expect(screen.getByRole("status")).toHaveTextContent("Image indisponible");
  await user.click(screen.getByRole("button", { name: "Jaquette suivante" }));
  expect(screen.getByAltText("Seconde")).toBeInTheDocument();
});

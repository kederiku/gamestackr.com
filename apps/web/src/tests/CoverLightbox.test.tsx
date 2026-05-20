/**
 * Tests P1 du `CoverLightbox` — clavier + focus management (a11y dynamique).
 *
 * Le composant a un focus trap + focus return + Escape + ArrowKeys
 * implémentés (cf. CoverLightbox.tsx l.41-115). Ce fichier teste
 * EXPLICITEMENT ces comportements pour qu'une régression future soit
 * attrapée par CI.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { describe, expect, it } from "vitest";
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

    await user.keyboard("{Escape}");

    // Lightbox démontée.
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: /visualisation des jaquettes/i })).not.toBeInTheDocument(),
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
});

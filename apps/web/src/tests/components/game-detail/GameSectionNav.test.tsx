import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { GameSectionNav } from "@/components/game-detail/GameSectionNav";
import { withQueryClientAndRouter } from "../../utils";

const sections = [
  { id: "playlists", label: "Let's Play", count: 5 },
  { id: "versions", label: "Versions", count: 3 },
  { id: "details", label: "Détails" },
] as const;

function setup() {
  render(
    withQueryClientAndRouter(
      <>
        <GameSectionNav sections={sections} />
        <section id="section-details" tabIndex={-1} aria-label="Détails">
          <a href="/studios">Studios</a>
        </section>
      </>,
    ),
  );
  const destination = screen.getByRole("region", { name: "Détails" });
  destination.scrollIntoView = vi.fn();
  const first = screen.getByRole("link", { name: /Let's Play/ });
  const last = screen.getByRole("link", { name: "Détails" });
  return { user: userEvent.setup(), first, last, destination };
}

describe("Sommaire de la fiche jeu", () => {
  it("donne un lien à chaque section et réserve les compteurs aux sections chiffrées", () => {
    const { first, last } = setup();
    expect(first).toHaveAttribute("aria-current", "location");
    expect(first).toHaveTextContent("(5)");
    expect(last).toHaveAttribute("href", "#section-details");
    expect(last).not.toHaveTextContent(/\(\d+\)/);
  });

  it("mène au contenu choisi à l’activation et reprend Tab dans cette section", async () => {
    const { user, last, destination } = setup();
    last.focus();
    await user.keyboard("{Enter}");
    expect(destination).toHaveFocus();
    expect(destination.scrollIntoView).toHaveBeenCalledOnce();
    expect(last).toHaveAttribute("aria-current", "location");
    await user.tab();
    expect(screen.getByRole("link", { name: "Studios" })).toHaveFocus();
  });

  it("Tab passe sur tous les liens", async () => {
    const { user, first, last } = setup();
    first.focus();
    await user.tab();
    expect(screen.getByRole("link", { name: /Versions/ })).toHaveFocus();
    await user.tab();
    expect(last).toHaveFocus();
  });

  it("les flèches bouclent sans changer la section courante", async () => {
    const { user, first, last } = setup();
    first.focus();
    await user.keyboard("{ArrowLeft}");
    expect(last).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(first).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("link", { name: /Versions/ })).toHaveFocus();
    expect(first).toHaveAttribute("aria-current", "location");
  });

  it("respecte les touches de début et de fin et préserve les raccourcis du navigateur", async () => {
    const { user, first, last } = setup();
    first.focus();
    await user.keyboard("{End}");
    expect(last).toHaveFocus();
    await user.keyboard("{Alt>}{ArrowLeft}{/Alt}");
    expect(last).toHaveFocus();
    await user.keyboard("{Home}");
    expect(first).toHaveFocus();
  });

  it("met aussi à jour la position courante au clic", async () => {
    const { user, last } = setup();
    await user.click(last);
    expect(last).toHaveAttribute("aria-current", "location");
  });
});

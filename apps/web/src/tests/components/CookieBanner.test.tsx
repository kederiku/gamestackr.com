/**
 * Tests du bandeau cookies informatif + de son store de fermeture.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { CookieBanner } from "@/components/CookieBanner";
import { useCookieNoticeStore } from "@/consent/store";

function renderBanner() {
  return render(
    <MemoryRouter>
      <CookieBanner />
    </MemoryRouter>,
  );
}

describe("CookieBanner", () => {
  beforeEach(() => {
    // Reset de l'état persistant entre les tests.
    useCookieNoticeStore.setState({ dismissed: false });
    try {
      window.localStorage.removeItem("gamestackr.cookie-notice");
    } catch {
      // ignore
    }
  });

  it("s'affiche tant qu'il n'est pas fermé, avec lien vers la politique cookies", () => {
    renderBanner();
    expect(screen.getByRole("region", { name: /cookies/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /en savoir plus/i })).toHaveClass("underline");
    expect(screen.getByRole("link", { name: /en savoir plus/i })).toHaveAttribute(
      "href",
      "/cookies",
    );
  });

  it("se ferme au clic sur « Compris » et marque le store comme dismissed", async () => {
    const user = userEvent.setup();
    renderBanner();
    await user.click(screen.getByRole("button", { name: /compris/i }));
    expect(useCookieNoticeStore.getState().dismissed).toBe(true);
    expect(screen.queryByRole("region", { name: /cookies/i })).not.toBeInTheDocument();
  });

  it("continue sur le pied de page quand le bouton est retiré au clavier", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CookieBanner />
        <footer>
          <a href="/">Accueil</a>
        </footer>
      </MemoryRouter>,
    );
    screen.getByRole("button", { name: "Compris" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("link", { name: "Accueil" })).toHaveFocus();
  });

  it("reste masqué si déjà dismissed", () => {
    useCookieNoticeStore.setState({ dismissed: true });
    renderBanner();
    expect(screen.queryByRole("region", { name: /cookies/i })).not.toBeInTheDocument();
  });
});

import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RouteError } from "@/components/RouteError";
import { renderRoute } from "../utils";

function CrashComponent(): never {
  throw new Error("Boom synchronous render error");
}

describe("RouteError", () => {
  it.each([
    [404, /explorer le catalogue/i, "/browse"],
    [401, /se connecter/i, "/login"],
  ] as const)("propose un lien utile pour le statut %i", async (status, name, href) => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    function Denied(): never {
      throw { status, statusText: "", internal: false, data: {} };
    }
    try {
      renderRoute([{ path: "/", Component: Denied, errorElement: <RouteError /> }]);
      expect(await screen.findByRole("link", { name })).toHaveAttribute("href", href);
      expect(screen.queryByRole("button", { name: /rafraîchir/i })).toBeNull();
      expect(screen.getByRole("alert")).toBeVisible();
    } finally {
      spy.mockRestore();
    }
  });

  it("affiche le titre générique quand un composant throw une Error JS", async () => {
    // jsdom + react-router loggent l'error capturée — silence le bruit
    // pour garder la sortie test propre.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    renderRoute([{ path: "/", Component: CrashComponent, errorElement: <RouteError /> }], {
      initialEntries: ["/"],
    });
    expect(
      await screen.findByRole("heading", { level: 1, name: /quelque chose s'est mal passé/i }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: /rafraîchir/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /retour à l'accueil/i })).toBeInTheDocument();
    spy.mockRestore();
  });

  it("clic sur 'Rafraîchir' appelle window.location.reload", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const reloadMock = vi.fn();
    // window.location.reload n'est pas mockable directement (read-only en jsdom).
    // On redéfinit la propriété location avec un object minimal qui contient
    // notre mock reload.
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      writable: true,
      configurable: true,
      value: { ...originalLocation, reload: reloadMock },
    });
    const user = userEvent.setup();
    renderRoute([{ path: "/", Component: CrashComponent, errorElement: <RouteError /> }], {
      initialEntries: ["/"],
    });
    await screen.findByText(/quelque chose s'est mal passé/i);
    await user.click(screen.getByRole("button", { name: /rafraîchir/i }));
    expect(reloadMock).toHaveBeenCalledOnce();
    // Restore — sinon les tests suivants verront le location mocké.
    Object.defineProperty(window, "location", {
      writable: true,
      configurable: true,
      value: originalLocation,
    });
    spy.mockRestore();
  });
});

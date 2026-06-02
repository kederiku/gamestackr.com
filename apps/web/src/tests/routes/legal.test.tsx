/**
 * Tests des pages légales (RGPD / LCEN) — contenu servi par l'API, rendu async.
 */

import { screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import CguPage from "@/routes/cgu";
import ConfidentialitePage from "@/routes/confidentialite";
import CookiesPage from "@/routes/cookies";
import MentionsLegalesPage from "@/routes/mentions-legales";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

const PAGES = [
  {
    Component: ConfidentialitePage,
    title: /politique de confidentialité/i,
    path: "/confidentialite",
  },
  { Component: MentionsLegalesPage, title: /mentions légales/i, path: "/mentions-legales" },
  { Component: CguPage, title: /conditions générales/i, path: "/cgu" },
  { Component: CookiesPage, title: /cookies/i, path: "/cookies" },
];

describe("Pages légales", () => {
  for (const { Component, title, path } of PAGES) {
    it(`${path} charge depuis l'API et rend titre + sommaire`, async () => {
      renderRoute([{ path, Component }], { initialEntries: [path] });
      // Contenu chargé via l'API (async).
      expect(await screen.findByRole("heading", { level: 1, name: title })).toBeInTheDocument();
      expect(screen.getByRole("navigation", { name: /sommaire/i })).toBeInTheDocument();
    });
  }

  it("affiche un état d'erreur récupérable si l'API échoue", async () => {
    server.use(
      http.get("*/v1/legal/:key/", () => HttpResponse.json({ detail: "boom" }, { status: 500 })),
    );
    renderRoute([{ path: "/confidentialite", Component: ConfidentialitePage }], {
      initialEntries: ["/confidentialite"],
    });
    expect(await screen.findByText(/document indisponible/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /réessayer/i })).toBeInTheDocument();
  });

  it("n'injecte pas de meta noindex sur les pages légales", async () => {
    renderRoute([{ path: "/confidentialite", Component: ConfidentialitePage }], {
      initialEntries: ["/confidentialite"],
    });
    await screen.findByRole("heading", { level: 1 });
    await waitFor(() =>
      expect(document.querySelector('meta[name="robots"][content*="noindex"]')).toBeNull(),
    );
  });
});

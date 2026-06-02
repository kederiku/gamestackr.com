/**
 * Tests des pages légales (RGPD / LCEN) — rendu + meta indexable.
 */

import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CguPage from "@/routes/cgu";
import ConfidentialitePage from "@/routes/confidentialite";
import CookiesPage from "@/routes/cookies";
import MentionsLegalesPage from "@/routes/mentions-legales";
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
    it(`${path} rend son titre et un sommaire`, () => {
      renderRoute([{ path, Component }], { initialEntries: [path] });
      expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
      // Sommaire ancré présent.
      expect(screen.getByRole("navigation", { name: /sommaire/i })).toBeInTheDocument();
    });

    it(`${path} n'injecte pas de meta noindex`, () => {
      renderRoute([{ path, Component }], { initialEntries: [path] });
      expect(document.querySelector('meta[name="robots"][content*="noindex"]')).toBeNull();
    });
  }
});

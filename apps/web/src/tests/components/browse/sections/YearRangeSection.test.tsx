/**
 * Tests YearRangeSection — slider double-poignée + commit au pointerup,
 * logique "couvre tout → undefined", sync depuis props, et garde null si les
 * bornes sont absentes / dégénérées.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";
import { YearRangeSection } from "@/components/browse/sections/YearRangeSection";
import { server } from "../../../msw/server";
import { withQueryClient } from "../../../utils";

// MSW global : /v1/games/year-range/ → { min: 1985, max: 2026 }.

describe("YearRangeSection", () => {
  it("rend le slider et 'Toutes les années' quand inactif", async () => {
    render(
      withQueryClient(
        <YearRangeSection yearMin={undefined} yearMax={undefined} onChange={() => {}} />,
      ),
    );
    await userEvent.setup().click(await screen.findByText("Année"));
    expect(await screen.findByLabelText("Année minimum")).toBeInTheDocument();
    expect(screen.getByText("Toutes les années")).toBeInTheDocument();
  });

  it("affiche la plage active 'X — Y' quand des bornes sont appliquées", async () => {
    render(withQueryClient(<YearRangeSection yearMin={2000} yearMax={2010} onChange={() => {}} />));
    await screen.findByLabelText("Année minimum");
    // "2000 — 2010" apparaît dans le subtitle ET le readout du slider.
    expect(screen.getAllByText("2000 — 2010").length).toBeGreaterThan(0);
  });

  it("expose les limites effectives et valide une modification sans événement clavier ni pointeur", async () => {
    const onChange = vi.fn();
    render(withQueryClient(<YearRangeSection yearMin={2000} yearMax={2010} onChange={onChange} />));
    const lower = await screen.findByRole("slider", { name: "Année minimum" });
    const upper = screen.getByRole("slider", { name: "Année maximum" });
    expect(lower).toHaveAttribute("max", "2010");
    expect(upper).toHaveAttribute("min", "2000");
    fireEvent.change(lower, { target: { value: "2008" } });
    expect(upper).toHaveAttribute("min", "2008");
    fireEvent.blur(lower);
    expect(onChange).toHaveBeenCalledWith({ min: 2008, max: 2010 });
  });

  it("commit le min au mouseUp et émet undefined pour la borne non touchée", async () => {
    const onChange = vi.fn();
    render(
      withQueryClient(
        <YearRangeSection yearMin={undefined} yearMax={undefined} onChange={onChange} />,
      ),
    );
    await userEvent.setup().click(await screen.findByText("Année"));
    const minInput = await screen.findByLabelText("Année minimum");
    fireEvent.change(minInput, { target: { value: "2005" } });
    fireEvent.mouseUp(minInput);
    // min déplacé → 2005 ; max resté à la borne haute (2026) → undefined.
    expect(onChange).toHaveBeenCalledWith({ min: 2005, max: undefined });
  });

  it("commit le max au mouseUp", async () => {
    const onChange = vi.fn();
    render(
      withQueryClient(
        <YearRangeSection yearMin={undefined} yearMax={undefined} onChange={onChange} />,
      ),
    );
    await userEvent.setup().click(await screen.findByText("Année"));
    const maxInput = await screen.findByLabelText("Année maximum");
    fireEvent.change(maxInput, { target: { value: "2015" } });
    fireEvent.mouseUp(maxInput);
    expect(onChange).toHaveBeenCalledWith({ min: undefined, max: 2015 });
  });

  it("se resynchronise quand les props de plage changent", async () => {
    const { rerender } = render(
      withQueryClient(<YearRangeSection yearMin={2000} yearMax={2010} onChange={() => {}} />),
    );
    await screen.findByLabelText("Année minimum");
    expect(screen.getAllByText("2000 — 2010").length).toBeGreaterThan(0);
    rerender(
      withQueryClient(<YearRangeSection yearMin={1990} yearMax={1995} onChange={() => {}} />),
    );
    await waitFor(() => expect(screen.getAllByText("1990 — 1995").length).toBeGreaterThan(0));
  });

  it("ne rend rien si les bornes sont dégénérées (min === max)", async () => {
    server.use(
      http.get("*/v1/games/year-range/", () => HttpResponse.json({ min: 2000, max: 2000 })),
    );
    const { container } = render(
      withQueryClient(
        <YearRangeSection yearMin={undefined} yearMax={undefined} onChange={() => {}} />,
      ),
    );
    // Laisse la query se résoudre, puis vérifie qu'aucun slider n'est rendu.
    await waitFor(() => expect(screen.queryByLabelText("Année minimum")).not.toBeInTheDocument());
    expect(container.querySelector("input[type=range]")).toBeNull();
  });
});

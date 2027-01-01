import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DisclosureButton, DisclosurePanel, useDisclosure } from "@/components/Disclosure";

function Example({ initialOpen = false }: { initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const disclosure = useDisclosure("details", open, () => setOpen((v) => !v));
  return (
    <>
      <DisclosureButton {...disclosure}>Détails</DisclosureButton>
      <DisclosurePanel {...disclosure}>
        <a href="/jeu">Voir le jeu</a>
      </DisclosurePanel>
    </>
  );
}

describe("Disclosure", () => {
  it("livre immédiatement le contenu ouvert côté serveur et omet le contenu fermé", () => {
    const { container: html } = render(null);
    html.innerHTML = renderToString(<Example initialOpen />);
    expect(html.querySelector("a")).toBeVisible();
    expect(html.querySelector("#details")).not.toHaveAttribute("inert");
    html.innerHTML = renderToString(<Example />);
    expect(html.querySelector("a")).toBeNull();
    expect(html.querySelector("#details")).toHaveAttribute("hidden");
  });

  it("neutralise le contenu dès la fermeture et autorise une réouverture en cours de sortie", async () => {
    const user = userEvent.setup();
    render(<Example initialOpen />);
    const toggle = screen.getByRole("button");
    const panel = document.getElementById("details");
    await user.click(toggle);
    expect(panel).toHaveAttribute("inert");
    expect(panel).toHaveAttribute("aria-hidden", "true");
    await user.click(toggle);
    expect(panel).not.toHaveAttribute("inert");
    expect(screen.getByRole("link")).toBeInTheDocument();
    await user.click(toggle);
    await waitFor(() => expect(panel).toHaveAttribute("hidden"));
    expect(screen.queryByText("Voir le jeu")).toBeNull();
  });

  it("masque immédiatement le contenu quand les animations sont réduites", async () => {
    const media = Object.assign(new EventTarget(), { matches: true });
    const stub = vi.spyOn(window, "matchMedia").mockReturnValue(media as unknown as MediaQueryList);
    try {
      const user = userEvent.setup();
      render(<Example />);
      const toggle = screen.getByRole("button");
      await user.click(toggle);
      expect(screen.getByRole("link")).toBeVisible();
      await user.click(toggle);
      expect(document.getElementById("details")).toHaveAttribute("hidden");
    } finally {
      stub.mockRestore();
    }
  });
});

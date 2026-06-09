/** Tests ShareButton — Web Share API si dispo, sinon fallback copie presse-papier. */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShareButton } from "@/components/ShareButton";

const URL = "https://gamestackr.com/playlists/1/videos/abc";

afterEach(() => {
  vi.restoreAllMocks();
  // Nettoie les overrides de navigator entre tests.
  Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
});

describe("ShareButton", () => {
  it("utilise navigator.share quand disponible", async () => {
    const shareSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: shareSpy, configurable: true });

    render(<ShareButton url={URL} title="Épisode 1" text="Creator · Jeu" />);
    fireEvent.click(screen.getByRole("button", { name: /partager/i }));

    await waitFor(() => expect(shareSpy).toHaveBeenCalledTimes(1));
    expect(shareSpy).toHaveBeenCalledWith({ title: "Épisode 1", text: "Creator · Jeu", url: URL });
  });

  it("retombe sur la copie presse-papier sans Web Share", async () => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

    render(<ShareButton url={URL} title="Épisode 1" />);
    fireEvent.click(screen.getByRole("button", { name: /partager/i }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(URL));
    // Feedback visuel : le label passe à « Copié ».
    expect(await screen.findByText("Copié")).toBeInTheDocument();
  });
});

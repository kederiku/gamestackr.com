/**
 * Tests VideoRow — progression, états watched/highlighted, fallback thumbnail,
 * subtitle optionnel, formatDuration visible, clamp progressRatio hors bornes.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { VideoRow } from "@/components/VideoRow";

/** Objet Video minimal valide pour les tests. */
const baseVideo = {
  id: 1,
  youtube_id: "abc123",
  title: "Episode 1",
  subtitle: null as string | null,
  thumbnail_url: null as string | null,
  duration_seconds: 90, // 1m 30s
};

describe("VideoRow — aria-label et icône selon l'état", () => {
  it("état normal → aria-label = titre de la vidéo", () => {
    render(<VideoRow video={baseVideo as never} />);
    expect(screen.getByRole("button", { name: "Episode 1" })).toBeInTheDocument();
  });

  it("isWatched → aria-label 'Vu : <titre>'", () => {
    render(<VideoRow video={baseVideo as never} isWatched />);
    expect(screen.getByRole("button", { name: "Vu : Episode 1" })).toBeInTheDocument();
  });

  it("highlighted → aria-label 'Lecture en cours : <titre>'", () => {
    render(<VideoRow video={baseVideo as never} highlighted />);
    expect(
      screen.getByRole("button", { name: "Lecture en cours : Episode 1" }),
    ).toBeInTheDocument();
  });

  it("highlighted ET isWatched → aria-label 'Vu : <titre>' (isWatched prioritaire dans l'aria-label)", () => {
    // Dans l'aria-label : isWatched est évalué en premier.
    // L'icône Play reste (highlighted prioritaire côté icône) — les deux comportements
    // sont intentionnellement asymétriques selon la source dans le code.
    render(<VideoRow video={baseVideo as never} highlighted isWatched />);
    expect(screen.getByRole("button", { name: "Vu : Episode 1" })).toBeInTheDocument();
  });
});

describe("VideoRow — icônes Play/CheckCircle/Chevron", () => {
  it("état normal → pas d'icône Play ni CheckCircle (chevron rendu)", () => {
    const { container } = render(<VideoRow video={baseVideo as never} />);
    // Le composant rend 3 SVG Lucide (chevron + éventuels dans la thumb).
    // On vérifie qu'aucun SVG n'a la classe text-accent (Play) ni
    // text-success (CheckCircle).
    const svgs = container.querySelectorAll("svg");
    const hasPlay = Array.from(svgs).some((s) => s.classList.contains("text-accent"));
    const hasCheck = Array.from(svgs).some((s) => s.classList.contains("text-success"));
    expect(hasPlay).toBe(false);
    expect(hasCheck).toBe(false);
  });

  it("isWatched → CheckCircle vert rendu", () => {
    const { container } = render(<VideoRow video={baseVideo as never} isWatched />);
    const svgs = container.querySelectorAll("svg");
    const hasCheck = Array.from(svgs).some((s) => s.classList.contains("text-success"));
    expect(hasCheck).toBe(true);
  });

  it("highlighted → icône Play accent rendue, pas de CheckCircle", () => {
    const { container } = render(<VideoRow video={baseVideo as never} highlighted />);
    const svgs = container.querySelectorAll("svg");
    const hasPlay = Array.from(svgs).some((s) => s.classList.contains("text-accent"));
    const hasCheck = Array.from(svgs).some((s) => s.classList.contains("text-success"));
    expect(hasPlay).toBe(true);
    expect(hasCheck).toBe(false);
  });

  it("highlighted ET isWatched → Play rendu (highlighted prioritaire sur isWatched)", () => {
    const { container } = render(<VideoRow video={baseVideo as never} highlighted isWatched />);
    const svgs = container.querySelectorAll("svg");
    const hasPlay = Array.from(svgs).some((s) => s.classList.contains("text-accent"));
    const hasCheck = Array.from(svgs).some((s) => s.classList.contains("text-success"));
    expect(hasPlay).toBe(true);
    expect(hasCheck).toBe(false);
  });
});

/**
 * Sélecteur du div de remplissage de la barre de progression.
 * La structure est : <div aria-hidden> (track) → <div style="width:X%"> (fill).
 * On cible le fill via son parent aria-hidden (le track) pour éviter de
 * matcher le div conteneur thumbnail (style="width:120px").
 */
function getProgressBarFill(container: HTMLElement): HTMLElement | null {
  const track = container.querySelector("[aria-hidden='true'][class*='inset-x-0']");
  return track ? (track.querySelector("[style*='width']") as HTMLElement | null) : null;
}

describe("VideoRow — barre de progression", () => {
  it("progressRatio > 0 ET !isWatched → barre de progression rendue", () => {
    const { container } = render(<VideoRow video={baseVideo as never} progressRatio={0.4} />);
    const fill = getProgressBarFill(container);
    expect(fill).toBeInTheDocument();
    expect(fill?.getAttribute("style")).toContain("40%");
  });

  it("progressRatio = 0 → pas de barre de progression", () => {
    const { container } = render(<VideoRow video={baseVideo as never} progressRatio={0} />);
    const fill = getProgressBarFill(container);
    expect(fill).toBeNull();
  });

  it("progressRatio > 0 ET isWatched → pas de barre (vidéo terminée)", () => {
    const { container } = render(
      <VideoRow video={baseVideo as never} progressRatio={0.8} isWatched />,
    );
    const fill = getProgressBarFill(container);
    expect(fill).toBeNull();
  });

  it("progressRatio négatif (-0.5) → clampé à 0 → pas de barre", () => {
    const { container } = render(<VideoRow video={baseVideo as never} progressRatio={-0.5} />);
    const fill = getProgressBarFill(container);
    expect(fill).toBeNull();
  });

  it("progressRatio > 1 (1.5) → clampé à 100% → barre à 100%", () => {
    const { container } = render(<VideoRow video={baseVideo as never} progressRatio={1.5} />);
    const fill = getProgressBarFill(container);
    expect(fill).toBeInTheDocument();
    expect(fill?.getAttribute("style")).toContain("100%");
  });

  it("progressRatio arrondi en % → 0.333 → 33%", () => {
    const { container } = render(<VideoRow video={baseVideo as never} progressRatio={0.333} />);
    const fill = getProgressBarFill(container);
    expect(fill?.getAttribute("style")).toContain("33%");
  });
});

describe("VideoRow — thumbnail et fallback", () => {
  it("conserve l’action et sa miniature de secours si la photo ne charge pas", () => {
    const { container } = render(<VideoRow video={baseVideo as never} highlighted />);
    fireEvent.error(screen.getByAltText(""));
    expect(container.querySelector(".art-vista")).toBeInTheDocument();
    expect(screen.getByRole("button")).toHaveAttribute("aria-current", "true");
  });

  it("thumbnail_url présente → utilisée comme src", () => {
    const videoWithThumb = { ...baseVideo, thumbnail_url: "https://example.com/thumb.jpg" };
    const { container } = render(<VideoRow video={videoWithThumb as never} />);
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe("https://example.com/thumb.jpg");
  });

  it("thumbnail_url absente → fallback i.ytimg.com/vi/<youtube_id>/hqdefault.jpg", () => {
    const videoNoThumb = { ...baseVideo, thumbnail_url: null, youtube_id: "xyz999" };
    const { container } = render(<VideoRow video={videoNoThumb as never} />);
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe("https://i.ytimg.com/vi/xyz999/hqdefault.jpg");
  });
});

describe("VideoRow — subtitle et durée", () => {
  it("subtitle présent → rendu dans le DOM", () => {
    const videoWithSub = { ...baseVideo, subtitle: "Sous-titre de la vidéo" };
    render(<VideoRow video={videoWithSub as never} />);
    expect(screen.getByText("Sous-titre de la vidéo")).toBeInTheDocument();
  });

  it("subtitle absent (null) → pas de paragraphe subtitle", () => {
    render(<VideoRow video={baseVideo as never} />);
    // Le subtitle null ne doit rien rendre
    // On vérifie que le titre est là mais pas de 2e paragraphe dans le bloc texte
    expect(screen.getByText("Episode 1")).toBeInTheDocument();
    // Aucun élément p supplémentaire avec du texte vide
    const paragraphs = screen.queryAllByRole("paragraph");
    expect(paragraphs.some((p) => p.textContent === "")).toBe(false);
  });

  it("durée formatée visible (duration_seconds=90 → '1m 30s')", () => {
    render(<VideoRow video={baseVideo as never} />);
    // formatDuration(90) = "1m 30s"
    expect(screen.getByText("1m 30s")).toBeInTheDocument();
  });

  it("durée formatée — entité heure (duration_seconds=3600 → '1h')", () => {
    const longVideo = { ...baseVideo, duration_seconds: 3600 };
    render(<VideoRow video={longVideo as never} />);
    expect(screen.getByText("1h")).toBeInTheDocument();
  });
});

describe("VideoRow — onClick", () => {
  it("onClick déclenché au clic sur le bouton", async () => {
    const onClick = vi.fn();
    const { default: userEvent } = await import("@testing-library/user-event");
    const user = userEvent.setup();
    render(<VideoRow video={baseVideo as never} onClick={onClick} />);
    await user.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

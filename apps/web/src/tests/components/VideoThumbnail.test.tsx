import { fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VideoThumbnail } from "@/components/VideoThumbnail";

const hq = "https://i.ytimg.com/vi/abc123/hqdefault.jpg";

describe("VideoThumbnail", () => {
  it("réserve le format vidéo avant le chargement différé", () => {
    render(<VideoThumbnail src={hq} />);
    const image = screen.getByAltText("");
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute("decoding", "async");
    expect(image).toHaveAttribute("width", "480");
    expect(image).toHaveAttribute("height", "270");
  });

  it("maintient un fond sombre derrière tout le numéro sur la miniature de secours", () => {
    render(<VideoThumbnail episodeNumber={123} />);
    expect(screen.getByText("EP 123")).toHaveClass("bg-overlay-strong");
  });

  it.each([
    [120, 90],
    [0, 0],
  ])("remplace la vignette HQ indisponible (%i × %i) chargée avant l’hydratation", (width, height) => {
    const thumbnail = <VideoThumbnail src={hq} episodeNumber={12} />;
    const container = document.body.appendChild(document.createElement("div"));
    container.innerHTML = renderToString(thumbnail);
    Object.defineProperties(screen.getByAltText(""), {
      complete: { value: true },
      naturalWidth: { value: width },
      naturalHeight: { value: height },
    });

    render(thumbnail, { container, hydrate: true });
    expect(screen.getByText("EP 12")).toBeInTheDocument();
  });

  it.each([
    ["https://i.ytimg.com/vi/abc123/default.jpg", 120, 90],
    ["https://example.com/hqdefault.jpg", 120, 90],
    [hq, 480, 360],
  ])("conserve l’image valide %s après un changement d’épisode", (src, width, height) => {
    const { rerender } = render(<VideoThumbnail src="/indisponible.jpg" episodeNumber={1} />);
    fireEvent.error(screen.getByAltText(""));
    expect(screen.getByText("EP 01")).toBeInTheDocument();

    rerender(<VideoThumbnail src={src} episodeNumber={2} />);
    const image = screen.getByAltText("");
    Object.defineProperties(image, {
      naturalWidth: { value: width },
      naturalHeight: { value: height },
    });
    fireEvent.load(image);
    expect(screen.getByAltText("")).toHaveAttribute("src", src);
  });
});

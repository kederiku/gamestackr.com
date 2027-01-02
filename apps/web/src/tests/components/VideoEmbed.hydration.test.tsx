import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { VideoEmbed } from "@/components/VideoEmbed";

it("garde la ligne réservée sous le lecteur lorsque le script YouTube est bloqué", async () => {
  const view = (
    <VideoEmbed youtubeId="abc123" onEnded={vi.fn()}>
      <p>La vidéo est hébergée par YouTube.</p>
    </VideoEmbed>
  );
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = renderToString(view);
  const initialBlocks = container.childElementCount;
  render(view, { container, hydrate: true });
  const frame = screen.getByTitle("Lecteur vidéo YouTube");
  const script = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
  if (!script) throw new Error("Script YouTube absent");

  await act(async () => {
    script.dispatchEvent(new Event("error"));
  });

  expect(container.childElementCount).toBe(initialBlocks);
  expect(screen.getByTitle("Lecteur vidéo YouTube")).toBe(frame);
  const caption = container.lastElementChild;
  expect(caption).toHaveClass("min-h-11");
  expect(caption).toContainElement(screen.getByText(/hébergée par YouTube/));
  expect(caption).toContainElement(screen.getByRole("button", { name: "Relancer le lecteur" }));
  expect(screen.getByRole("status")).toHaveTextContent("Le lecteur ne répond pas.");
});

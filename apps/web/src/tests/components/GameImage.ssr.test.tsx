// @vitest-environment node
import type { components } from "@gamestackr/api-types";
import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { GameImage } from "@/components/GameImage";

function renderHero(variants: components["schemas"]["Asset"]["variants"], priority = true) {
  return renderToString(
    <GameImage
      slug="ice"
      name="Ice"
      preferredType="HERO"
      aspectRatio="landscape"
      priority={priority}
      assets={[{ id: 1, type: "HERO", image: "/ice.jpg", variants }]}
    />,
  );
}

it("précharge uniquement le premier format du panorama dans le HTML serveur", () => {
  const html = renderHero({
    avif: { 720: "/ice-720.avif", 1080: "/ice-1080.avif" },
    webp: { 720: "/ice-720.webp" },
  });
  const links = html.match(/<link [^>]+>/g) ?? [];
  expect(links).toHaveLength(1);
  expect(links[0]).toContain('rel="preload"');
  expect(links[0]).toContain('fetchPriority="high"');
  expect(links[0]).toContain('type="image/avif"');
  expect(links[0]).toContain('imageSrcSet="/ice-720.avif 720w, /ice-1080.avif 1080w"');
  expect(links[0]).toContain('imageSizes="(min-width: 1680px) 1616px, 100vw"');
  expect(links[0]).not.toContain("href=");
  expect(html).toContain('sizes="(min-width: 1680px) 1616px, 100vw"');
});

it("réserve le préchargement natif de l’original aux panoramas prioritaires sans variantes", () => {
  expect(renderHero({})).toContain('rel="preload" as="image" href="/ice.jpg"');
  expect(renderHero({}, false)).not.toContain('rel="preload"');
  expect(renderHero({ avif: { 720: "/ice-720.avif" } }, false)).not.toContain('rel="preload"');
});

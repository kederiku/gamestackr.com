import { expect, it } from "vitest";
import { gameScene, gameScenes, SCENES } from "@/lib/gameScene";

const sample = (slug: string) => ({ genres: [{ slug }] });

it("sélectionne l'illustration selon le genre, même en présence de plusieurs genres", () => {
  expect(SCENES[gameScene(sample("action-adventure"))]).toBe("vista");
  expect(SCENES[gameScene({ genres: [{ slug: "action" }, { slug: "survival-horror" }] })]).toBe(
    "station",
  );
  expect(SCENES[gameScene({ genres: [] })]).toBe("vista");
});

it("réserve aux jeux leurs scènes préférées avant de départager les doublons", () => {
  const games = ["action-adventure", "rpg", "rpg", "rpg", "survival-horror"].map(sample);
  const indices = gameScenes(games);
  expect(new Set(indices).size).toBe(games.length);
  expect(indices[0]).toBe(gameScene(sample("action-adventure")));
  expect(indices[4]).toBe(gameScene(sample("survival-horror")));
});

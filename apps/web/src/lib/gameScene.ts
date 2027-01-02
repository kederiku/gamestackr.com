/** Les visuels du jeu sont toujours prioritaires sur ces décors éditoriaux. */
export const SCENES = ["vista", "frost", "maple", "orbit", "station"] as const;

type SceneGame = { genres?: readonly { slug?: string }[] };

export function gameScene(game: SceneGame) {
  const genres = new Set(game.genres?.map((genre) => genre.slug));
  if (genres.has("horror") || genres.has("survival-horror")) return SCENES.indexOf("station");
  if (genres.has("shooter") || genres.has("space") || genres.has("sci-fi"))
    return SCENES.indexOf("orbit");
  if (genres.has("rpg") || genres.has("jrpg") || genres.has("platformer"))
    return SCENES.indexOf("frost");
  if (genres.has("fighting") || genres.has("strategy") || genres.has("hack-and-slash"))
    return SCENES.indexOf("maple");
  return SCENES.indexOf("vista");
}

/** Réserver une scène par genre avant d'attribuer les décors encore libres. */
export function gameScenes(games: readonly SceneGame[]) {
  const preferred = games.map(gameScene);
  const available = SCENES.map((_, i) => i).filter((i) => !preferred.includes(i));
  return preferred.map((scene, i) =>
    preferred.indexOf(scene) === i ? scene : (available.shift() ?? scene),
  );
}

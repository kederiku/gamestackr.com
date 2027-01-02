import { shuffle } from "./shuffle";

type CategoryKind = "tag" | "genre" | "franchise";

type CategoryRow<K extends CategoryKind> = {
  kind: K;
  id: number;
  slug: string;
  title: string;
  key: string;
};

export type HomeRow =
  | CategoryRow<"tag">
  | CategoryRow<"genre">
  | CategoryRow<"franchise">
  | {
      kind: "creator";
      slug: string;
      title: string;
      avatarUrl?: string;
      key: string;
      /** Total annoté côté serveur, indépendant de la taille de l'échantillon affiché. */
      playlistsCount: number | null;
    };

interface CategorySource {
  id: number;
  name: string;
  slug?: string;
  games_count?: number;
}

interface CreatorSource {
  name: string;
  slug?: string;
  avatar_url?: string | null;
  playlists_count?: number | null;
}

export interface HomeSources {
  tags: CategorySource[];
  genres: CategorySource[];
  franchises: CategorySource[];
  creators?: CreatorSource[];
}

export const MIN_GAMES_PER_ROW = 10;
const MAX_TAG_ROWS = 15;
const MAX_GENRE_ROWS = 15;
const MAX_FRANCHISE_ROWS = 25;
const CREATOR_ROW_EVERY = 5;

function sampleCategories<K extends CategoryKind>(
  items: CategorySource[],
  kind: K,
  limit: number,
): CategoryRow<K>[] {
  // Sans annotation du serveur, HomeRow vérifie le seuil après le fetch.
  const eligible = items.filter(
    (item): item is CategorySource & { slug: string } =>
      typeof item.slug === "string" &&
      item.slug !== "" &&
      (item.games_count === undefined || item.games_count >= MIN_GAMES_PER_ROW),
  );
  return shuffle(eligible)
    .slice(0, limit)
    .map(({ id, slug, name }) => ({ kind, id, slug, title: name, key: `${kind}:${id}` }));
}

export function generateHomeRows({
  tags,
  genres,
  franchises,
  creators = [],
}: HomeSources): HomeRow[] {
  // L'ordre des tirages est commun aux deux applications.
  const tagRows = sampleCategories(tags, "tag", MAX_TAG_ROWS);
  const genreRows = sampleCategories(genres, "genre", MAX_GENRE_ROWS);
  const franchiseRows = sampleCategories(franchises, "franchise", MAX_FRANCHISE_ROWS);

  // À titre égal, le genre est prioritaire, suivi de la franchise et du tag.
  const seenTitles = new Set<string>();
  const uniqueRows = [...genreRows, ...franchiseRows, ...tagRows].filter((row) => {
    const title = row.title.toLowerCase();
    if (seenTitles.has(title)) return false;
    seenTitles.add(title);
    return true;
  });
  const gameRows = shuffle(uniqueRows);
  const eligibleCreators = shuffle(
    creators.filter((creator): creator is CreatorSource & { slug: string } =>
      Boolean(creator.slug),
    ),
  ).values();

  const rows: HomeRow[] = [];
  for (const [index, row] of gameRows.entries()) {
    rows.push(row);
    if ((index + 1) % CREATOR_ROW_EVERY !== 0) continue;
    const creator = eligibleCreators.next().value;
    if (creator) {
      rows.push({
        kind: "creator",
        slug: creator.slug,
        title: creator.name,
        avatarUrl: creator.avatar_url || undefined,
        key: `creator:${creator.slug}`,
        playlistsCount: creator.playlists_count ?? null,
      });
    }
  }
  return rows;
}

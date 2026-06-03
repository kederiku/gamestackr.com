import type { components } from "@gamestackr/api-types";
import { render } from "@testing-library/react-native";
import { Image } from "expo-image";
import { FlatList } from "react-native";
import { Carousel } from "@/components/Carousel";

type Game = components["schemas"]["Game"];

// expo-image : on espionne Image.prefetch pour vérifier les URLs pré-chargées.
// Le spy est créé dans la factory (hoistée) puis récupéré via le module mocké.
jest.mock("expo-image", () => {
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    Image: Object.assign(View, { prefetch: jest.fn() }),
  };
});

const prefetchMock = Image.prefetch as unknown as jest.Mock;

// Children lourds stubés : on ne teste ici que la logique de prefetch.
jest.mock("@/components/GameCard", () => {
  const { View } = jest.requireActual("react-native");
  return { __esModule: true, GameCard: () => <View /> };
});
jest.mock("@/components/Skeleton", () => {
  const { View } = jest.requireActual("react-native");
  return { __esModule: true, SkeletonCard: () => <View /> };
});

// pickAssetSource → URL déterministe (l'id de l'image) pour des assertions simples.
jest.mock("@/lib/imageVariants", () => ({
  pickAssetSource: (asset: { image: string }) => asset.image,
}));

function makeGame(id: number): Game {
  return {
    id,
    name: `Game ${id}`,
    slug: `game-${id}`,
    // Un seul asset LIBRARY dont l'URL = un marqueur lisible.
    assets: [{ type: "LIBRARY", image: `url-${id}`, variants: {} }],
  } as unknown as Game;
}

describe("Carousel — prefetch en seamless loop", () => {
  beforeEach(() => prefetchMock.mockClear());

  it("wrappe les index de prefetch autour de la longueur réelle (loop)", () => {
    const games = [makeGame(0), makeGame(1), makeGame(2), makeGame(3)];
    const { UNSAFE_getByType } = render(<Carousel games={games} loop />);

    const onViewableItemsChanged = UNSAFE_getByType(FlatList).props
      .onViewableItemsChanged as (info: { viewableItems: { index: number | null }[] }) => void;

    // En loop, renderedItems = 3× games (indices 0..11). On simule une position
    // visible dans le 2e bloc, proche de la frontière droite : index 7 = jeu
    // réel n°3 (7 % 4). Les 4 prochains à prefetch doivent wrapper : 0,1,2,3.
    onViewableItemsChanged({ viewableItems: [{ index: 7 }] });

    expect(prefetchMock).toHaveBeenCalledTimes(1);
    expect(prefetchMock).toHaveBeenCalledWith(
      expect.arrayContaining(["url-0", "url-1", "url-2", "url-3"]),
    );
  });

  it("ne wrappe pas en mode pagination (s'arrête au bord)", () => {
    const games = [makeGame(0), makeGame(1), makeGame(2), makeGame(3)];
    const { UNSAFE_getByType } = render(
      <Carousel games={games} hasNextPage onLoadMore={() => undefined} />,
    );

    const onViewableItemsChanged = UNSAFE_getByType(FlatList).props
      .onViewableItemsChanged as (info: { viewableItems: { index: number | null }[] }) => void;

    // Dernier item visible = index 2 → prefetch s'arrête à url-3, sans wrapper
    // vers url-0/url-1.
    onViewableItemsChanged({ viewableItems: [{ index: 2 }] });

    expect(prefetchMock).toHaveBeenCalledWith(["url-3"]);
  });
});

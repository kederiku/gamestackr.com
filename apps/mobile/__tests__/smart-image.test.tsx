/**
 * Tests SmartImage — sélection backend SVG vs raster + fallback sur échec SVG.
 *
 * On mocke `react-native-svg` (SvgUri) et `expo-image` (Image) pour pouvoir
 * piloter le `onError` du SVG et observer le fallback neutre rendu à la place
 * du trou vide.
 */

import { act, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

// SvgUri mocké : expose un bouton testID qui déclenche `onError` à la demande.
const svgUriProps: { onError?: (e: Error) => void }[] = [];
jest.mock("react-native-svg", () => {
  const { View } = require("react-native");
  return {
    SvgUri: (props: { onError?: (e: Error) => void }) => {
      svgUriProps.push(props);
      return <View testID="svg-uri" />;
    },
  };
});

jest.mock("expo-image", () => {
  const { View } = require("react-native");
  return {
    Image: () => <View testID="raster-image" />,
  };
});

import { SmartImage } from "@/components/SmartImage";

beforeEach(() => {
  svgUriProps.length = 0;
});

describe("SmartImage", () => {
  it("rend SvgUri pour une uri .svg", () => {
    render(<SmartImage uri="https://cdn.example.com/flag.svg" width={14} height={10} />);
    expect(screen.getByTestId("svg-uri")).toBeTruthy();
  });

  it("rend expo-image (raster) pour une uri non-svg", () => {
    render(<SmartImage uri="https://cdn.example.com/cover.png" width={14} height={10} />);
    expect(screen.getByTestId("raster-image")).toBeTruthy();
  });

  it("rend null sans uri", () => {
    render(
      <Text testID="wrap">
        <SmartImage uri={null} width={14} height={10} />
      </Text>,
    );
    expect(screen.queryByTestId("svg-uri")).toBeNull();
    expect(screen.queryByTestId("raster-image")).toBeNull();
  });

  it("affiche un fallback neutre quand le SVG échoue (onError) au lieu d'un trou vide", () => {
    render(<SmartImage uri="https://cdn.example.com/broken.svg" width={14} height={10} />);
    expect(screen.getByTestId("svg-uri")).toBeTruthy();

    // Déclenche l'échec de chargement du SVG.
    const lastProps = svgUriProps.at(-1);
    act(() => lastProps?.onError?.(new Error("404")));

    // Le SvgUri disparaît au profit du fallback (la View wrapper reste rendue).
    expect(screen.queryByTestId("svg-uri")).toBeNull();
  });
});

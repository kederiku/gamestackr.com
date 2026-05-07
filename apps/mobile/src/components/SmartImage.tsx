import { Image, type ImageContentFit, type ImageStyle } from "expo-image";
import { type StyleProp, View } from "react-native";
import { SvgUri } from "react-native-svg";

interface SmartImageProps {
  uri: string | null | undefined;
  width: number;
  height: number;
  /** Style cosmétique (borderRadius, etc.). On type sur ImageStyle qui est
   *  un sous-ensemble compatible de ViewStyle pour nos besoins (border,
   *  margin, etc.). Si on type ViewStyle, expo-image rejette parce que
   *  `overflow: "scroll"` existe sur ViewStyle mais pas ImageStyle. */
  style?: StyleProp<ImageStyle>;
  /** Pour les rasters — ignoré sur SVG (qui s'adapte au viewBox). */
  contentFit?: ImageContentFit;
  accessibilityLabel?: string;
}

const SVG_SUFFIX = ".svg";

/** Rend une image depuis une URL distante en choisissant le bon backend :
 *  - `.svg` → `SvgUri` (react-native-svg). `expo-image` et le Image natif RN
 *    ne supportent pas le SVG sur iOS/Android.
 *  - autre → `expo-image` avec cache et contentFit.
 *
 *  Les borderRadius/style appliqués sur la View wrapper du SVG via
 *  `overflow: hidden` pour clip les coins arrondis (SvgUri seul n'a pas
 *  de border-radius natif). */
export function SmartImage({
  uri,
  width,
  height,
  style,
  contentFit = "contain",
  accessibilityLabel,
}: SmartImageProps) {
  if (!uri) return null;
  // On regarde uniquement le pathname (sans query string) pour le suffix.
  const path = uri.toLowerCase().split("?")[0] ?? "";
  const isSvg = path.endsWith(SVG_SUFFIX);

  if (isSvg) {
    return (
      <View
        accessibilityLabel={accessibilityLabel}
        style={[{ width, height, overflow: "hidden" }, style]}
      >
        <SvgUri uri={uri} width={width} height={height} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={[{ width, height }, style]}
      contentFit={contentFit}
      accessibilityLabel={accessibilityLabel}
    />
  );
}

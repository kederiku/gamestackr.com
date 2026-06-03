import { useEffect, useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { useGameYearRange } from "@/api/queries";
import { useColors } from "@/lib/useThemeSync";
import { FilterSection } from "../FilterSection";

interface YearRangeSectionProps {
  yearMin: number | undefined;
  yearMax: number | undefined;
  onChange: (range: { min?: number; max?: number }) => void;
}

/** Plage d'années via 2 TextInputs numériques (pas de slider RN sans
 *  @react-native-community/slider, qui ne supporte pas le double-thumb).
 *  Bornes globales chargées depuis /v1/games/year-range/ pour valider
 *  les inputs (si user tape 1900 et bound = 1985, on clamp à 1985). */
export function YearRangeSection({ yearMin, yearMax, onChange }: YearRangeSectionProps) {
  const { data: bounds } = useGameYearRange();
  const colors = useColors();

  // Inputs locaux (string) — on commit au blur pour éviter d'appeler onChange
  // à chaque keystroke (ce qui re-render le drawer entier).
  const [minStr, setMinStr] = useState(yearMin !== undefined ? String(yearMin) : "");
  const [maxStr, setMaxStr] = useState(yearMax !== undefined ? String(yearMax) : "");

  // Refs miroir des valeurs courantes : le onBlur d'un input commit avec les
  // deux valeurs à jour (évite la stale closure où, en blurrant min, on émet
  // un maxStr périmé capturé au render précédent).
  const minStrRef = useRef(minStr);
  const maxStrRef = useRef(maxStr);

  useEffect(() => {
    const next = yearMin !== undefined ? String(yearMin) : "";
    setMinStr(next);
    minStrRef.current = next;
  }, [yearMin]);
  useEffect(() => {
    const next = yearMax !== undefined ? String(yearMax) : "";
    setMaxStr(next);
    maxStrRef.current = next;
  }, [yearMax]);

  const handleMinChange = (text: string) => {
    minStrRef.current = text;
    setMinStr(text);
  };
  const handleMaxChange = (text: string) => {
    maxStrRef.current = text;
    setMaxStr(text);
  };

  if (!bounds || bounds.min == null || bounds.max == null || bounds.min === bounds.max) {
    return null;
  }
  const lo = bounds.min;
  const hi = bounds.max;

  // Commit toujours avec les dernières valeurs (refs), pas une closure périmée.
  function commit() {
    const parsedMin = parseClamp(minStrRef.current, lo, hi);
    const parsedMax = parseClamp(maxStrRef.current, lo, hi);
    // Si min > max (input incohérent), on swap silencieusement.
    const [finalMin, finalMax] =
      parsedMin !== undefined && parsedMax !== undefined && parsedMin > parsedMax
        ? [parsedMax, parsedMin]
        : [parsedMin, parsedMax];
    // Plage couvrant tout = on émet undefined pour garder la state propre.
    onChange({
      min: finalMin === lo ? undefined : finalMin,
      max: finalMax === hi ? undefined : finalMax,
    });
  }

  const isActive = yearMin !== undefined || yearMax !== undefined;

  // Style commun aux deux inputs — harmonisé avec le search input des autres
  // sections (pill 999 radius, paddingVertical 10).
  const inputStyle = {
    backgroundColor: colors.bgChip,
    color: colors.text,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    textAlign: "center" as const,
  };

  return (
    <FilterSection title="Année" defaultOpen={isActive}>
      {/* Layout : labels en haut, inputs en row, tiret centré sur la ligne
       *  des inputs (pas des labels). On utilise un container qui réserve
       *  la hauteur du label via marginTop sur le tiret. */}
      <View className="flex-row items-end gap-2">
        <View className="flex-1">
          <Text className="mb-1.5 ml-3 text-text-muted text-xs">De</Text>
          <TextInput
            value={minStr}
            onChangeText={handleMinChange}
            onBlur={commit}
            keyboardType="number-pad"
            maxLength={4}
            placeholder={String(lo)}
            placeholderTextColor={colors.textDim}
            style={inputStyle}
            accessibilityLabel="Année minimum"
          />
        </View>
        <View style={{ paddingBottom: 12 }}>
          <Text style={{ color: colors.textDim, fontSize: 14 }}>—</Text>
        </View>
        <View className="flex-1">
          <Text className="mb-1.5 ml-3 text-text-muted text-xs">À</Text>
          <TextInput
            value={maxStr}
            onChangeText={handleMaxChange}
            onBlur={commit}
            keyboardType="number-pad"
            maxLength={4}
            placeholder={String(hi)}
            placeholderTextColor={colors.textDim}
            style={inputStyle}
            accessibilityLabel="Année maximum"
          />
        </View>
      </View>
      <Text className="mt-3 ml-3 text-text-dim text-xs">
        Catalogue : {lo} → {hi}
      </Text>
    </FilterSection>
  );
}

function parseClamp(raw: string, lo: number, hi: number): number | undefined {
  if (!raw.trim()) return undefined;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return undefined;
  return Math.min(hi, Math.max(lo, n));
}

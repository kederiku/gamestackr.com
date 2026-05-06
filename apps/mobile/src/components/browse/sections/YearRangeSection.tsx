import { useEffect, useState } from "react";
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

  useEffect(() => {
    setMinStr(yearMin !== undefined ? String(yearMin) : "");
  }, [yearMin]);
  useEffect(() => {
    setMaxStr(yearMax !== undefined ? String(yearMax) : "");
  }, [yearMax]);

  if (!bounds || bounds.min == null || bounds.max == null || bounds.min === bounds.max) {
    return null;
  }
  const lo = bounds.min;
  const hi = bounds.max;

  function commit(rawMin: string, rawMax: string) {
    const parsedMin = parseClamp(rawMin, lo, hi);
    const parsedMax = parseClamp(rawMax, lo, hi);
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

  return (
    <FilterSection title="Année" defaultOpen={isActive}>
      <View className="flex-row items-center gap-2">
        <View className="flex-1">
          <Text className="mb-1 text-text-muted text-xs">De</Text>
          <TextInput
            value={minStr}
            onChangeText={setMinStr}
            onBlur={() => commit(minStr, maxStr)}
            keyboardType="number-pad"
            maxLength={4}
            placeholder={String(lo)}
            placeholderTextColor={colors.textDim}
            style={{
              backgroundColor: colors.bgChip,
              color: colors.text,
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 8,
              fontSize: 14,
            }}
            accessibilityLabel="Année minimum"
          />
        </View>
        <Text className="mt-4 text-text-dim">—</Text>
        <View className="flex-1">
          <Text className="mb-1 text-text-muted text-xs">À</Text>
          <TextInput
            value={maxStr}
            onChangeText={setMaxStr}
            onBlur={() => commit(minStr, maxStr)}
            keyboardType="number-pad"
            maxLength={4}
            placeholder={String(hi)}
            placeholderTextColor={colors.textDim}
            style={{
              backgroundColor: colors.bgChip,
              color: colors.text,
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 8,
              fontSize: 14,
            }}
            accessibilityLabel="Année maximum"
          />
        </View>
      </View>
      <Text className="mt-2 text-text-dim text-xs">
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

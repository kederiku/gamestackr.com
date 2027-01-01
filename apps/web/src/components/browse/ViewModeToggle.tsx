import { LayoutGrid, List } from "lucide-react";
import { SegmentedControl } from "@/components/SegmentedControl";

export type BrowseViewMode = "grid" | "list";

interface ViewModeToggleProps {
  mode: BrowseViewMode;
  onChange: (mode: BrowseViewMode) => void;
}

export function ViewModeToggle({ mode, onChange }: ViewModeToggleProps) {
  return (
    <SegmentedControl
      iconOnly
      label="Mode d'affichage des résultats"
      value={mode}
      onChange={onChange}
      options={[
        { value: "grid", label: "Affichage en grille", icon: LayoutGrid },
        { value: "list", label: "Affichage en liste", icon: List },
      ]}
    />
  );
}

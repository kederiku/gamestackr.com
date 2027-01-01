import { LayoutGrid, List } from "lucide-react";
import { cn } from "@/lib/cn";

export type BrowseViewMode = "grid" | "list";

interface ViewModeToggleProps {
  mode: BrowseViewMode;
  onChange: (mode: BrowseViewMode) => void;
}

export function ViewModeToggle({ mode, onChange }: ViewModeToggleProps) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: `role="group"` sur <div> est valide ARIA et préserve le styling pill (fieldset apporte un legend / border par défaut indésirables ici)
    <div
      className="flex items-center rounded-button bg-bg-elevated"
      role="group"
      aria-label="Mode d'affichage des résultats"
    >
      {(["grid", "list"] as const).map((m) => {
        const Icon = m === "grid" ? LayoutGrid : List;
        const active = mode === m;
        return (
          <button
            key={m}
            type="button"
            onClick={() => onChange(m)}
            aria-pressed={active}
            aria-label={m === "grid" ? "Affichage en grille" : "Affichage en liste"}
            className={cn(
              "grid size-11 place-items-center rounded-button transition-colors",
              active ? "bg-bg-chip-active text-accent" : "text-text-muted hover:text-text",
            )}
          >
            <Icon size={19} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

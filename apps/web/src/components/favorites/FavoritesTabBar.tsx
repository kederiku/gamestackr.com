import { useRef } from "react";
import { cn } from "@/lib/cn";
import type { FavoritesTab } from "./FavoritesEmptyState";

const TABS: { key: FavoritesTab; label: string }[] = [
  { key: "all", label: "Tout" },
  { key: "game", label: "Jeux" },
  { key: "playlist", label: "Playlists" },
];

interface FavoritesTabBarProps {
  tab: FavoritesTab;
  onChange: (tab: FavoritesTab) => void;
  /** Compteur par onglet, affiché en pastille (greffe direction utilitaire). */
  counts: Record<FavoritesTab, number>;
}

/**
 * Onglets de filtre des favoris — `tablist` accessible avec navigation au
 * clavier (roving tabindex + flèches gauche/droite, pattern WAI-ARIA tabs).
 * Chaque onglet affiche son compteur.
 */
export function FavoritesTabBar({ tab, onChange, counts }: FavoritesTabBarProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const dir = e.key === "ArrowRight" ? 1 : -1;
    const next = (index + dir + TABS.length) % TABS.length;
    const target = TABS[next];
    if (!target) return;
    onChange(target.key);
    refs.current[next]?.focus();
  };

  return (
    <div role="tablist" aria-label="Filtrer les favoris" className="flex gap-1.5">
      {TABS.map((t, i) => {
        const active = tab === t.key;
        return (
          <button
            key={t.key}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.key)}
            onKeyDown={(e) => handleKeyDown(e, i)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-pill px-4 py-1.5 font-medium text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/60",
              active
                ? "bg-bg-chip-active text-text"
                : "bg-bg-chip text-text-muted hover:bg-bg-chip-active/60 hover:text-text",
            )}
          >
            {t.label}
            {counts[t.key] > 0 ? (
              <span className="font-mono text-[11px] text-current/60 tabular-nums">
                {counts[t.key]}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

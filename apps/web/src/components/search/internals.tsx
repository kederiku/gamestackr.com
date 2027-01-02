import { type Library, SearchX } from "lucide-react";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/Skeleton";
import { cn } from "@/lib/cn";

interface SectionWrapperProps {
  title: string;
  icon: typeof Library;
  count?: number;
  children: ReactNode;
}

export function SectionWrapper({ title, icon: Icon, count, children }: SectionWrapperProps) {
  return (
    <fieldset className="min-w-0 border-bg-divider/40 border-b last:border-b-0">
      <legend className="flex items-center gap-2 px-4 pt-3.5 pb-2">
        <Icon size={12} strokeWidth={2.25} aria-hidden="true" className="text-accent" />
        <h2 className="font-semibold text-sm text-text">
          {title}
          {count != null ? (
            <span className="ml-1.5 font-normal text-text-dim tabular-nums">({count})</span>
          ) : null}
        </h2>
      </legend>
      <div className="pb-1.5">{children}</div>
    </fieldset>
  );
}

interface InitialBadgeProps {
  name: string;
  kind: string;
}

export function InitialBadge({ name, kind }: InitialBadgeProps) {
  const initial = (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();
  return (
    <div
      aria-hidden
      className={cn(
        "grid size-10 shrink-0 place-items-center font-semibold",
        kind === "creator"
          ? "rounded-full bg-bg-chip-active text-text"
          : "rounded-button bg-accent-muted text-accent",
      )}
    >
      {initial}
    </div>
  );
}

interface KbdHintProps {
  keys: string[];
  label: string;
}

/**
 * Pill kbd + label utilisée dans le footer du modal GlobalSearch.
 *
 * WHY : signal les raccourcis clavier disponibles ("↑↓ Naviguer", "↵ Ouvrir",
 *   "Esc Fermer") pour les utilisateurs power. Style cohérent avec le badge
 *   "⌘K" du trigger button. Hidden sur mobile (pas de clavier physique).
 */
export function KbdHint({ keys, label }: KbdHintProps) {
  return (
    <span className="flex items-center gap-1">
      {keys.map((k) => (
        <kbd
          key={k}
          className="inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-bg-divider/60 bg-bg-chip px-1 font-medium font-mono text-xs text-text-muted"
        >
          {k}
        </kbd>
      ))}
      <span className="text-text-dim">{label}</span>
    </span>
  );
}

export function GlobalSearchNoResults({ query }: { query: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 px-5 py-9 text-center">
      <SearchX size={26} className="text-accent" aria-hidden />
      <div className="max-w-full space-y-1">
        <p className="font-semibold text-text">Aucun résultat</p>
        <p className="wrap-anywhere text-pretty text-sm text-text-muted">
          Aucun titre ne correspond à « {query} ». Essaie avec moins de mots.
        </p>
      </div>
    </div>
  );
}

export function SearchPending() {
  return (
    <div role="status" aria-label="Recherche en cours" aria-busy="true" className="space-y-4 p-4">
      {[0, 1, 2].map((id) => (
        <div key={id} className="flex items-center gap-3">
          <Skeleton className="size-10 shrink-0 rounded-button" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-2/3 max-w-64" />
            <Skeleton className="h-2 w-1/3 max-w-28" />
          </div>
        </div>
      ))}
    </div>
  );
}

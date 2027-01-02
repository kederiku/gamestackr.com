import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

interface Choice<T> {
  value: T;
  label: string;
  icon: LucideIcon;
}

interface SegmentedControlProps<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly [Choice<T>, Choice<T>] | readonly [Choice<T>, Choice<T>, Choice<T>];
  iconOnly?: boolean;
}

/** Les commandes restent fixes. Seul le fond suit la sélection. */
export function SegmentedControl<T extends string>({
  label,
  value,
  onChange,
  options,
  iconOnly,
}: SegmentedControlProps<T>) {
  const active = options.findIndex((option) => option.value === value);
  return (
    // biome-ignore lint/a11y/useSemanticElements: groupe de boutons de présentation, hors formulaire
    <div
      role="group"
      aria-label={label}
      className="relative isolate inline-grid max-w-full shrink-0 auto-cols-fr grid-flow-col self-start rounded-button bg-bg-elevated"
    >
      {active >= 0 && (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 -z-10 rounded-button bg-bg-chip-active motion-safe:transition-transform motion-safe:duration-(--duration-normal)",
            options.length === 2 ? "w-1/2" : "w-1/3",
            active === 1 && "translate-x-full",
            active === 2 && "translate-x-[200%]",
          )}
        />
      )}
      {options.map(({ value: item, label: name, icon: Icon }, i) => (
        <button
          type="button"
          key={item}
          aria-pressed={i === active}
          title={iconOnly ? name : undefined}
          aria-label={iconOnly ? name : undefined}
          onClick={() => onChange(item)}
          onKeyDown={(event) => {
            if (
              event.altKey ||
              event.ctrlKey ||
              event.metaKey ||
              event.shiftKey ||
              event.nativeEvent.isComposing
            )
              return;
            const count = options.length;
            const keys: Record<string, number> = {
              ArrowLeft: (i + count - 1) % count,
              ArrowRight: (i + 1) % count,
              Home: 0,
              End: count - 1,
            };
            const next = keys[event.key];
            if (next === undefined) return;
            event.preventDefault();
            const target = event.currentTarget.parentElement?.querySelectorAll("button")[next];
            target?.focus({ preventScroll: true });
            target?.click();
          }}
          className={cn(
            "pressable inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-button font-medium text-sm",
            iconOnly ? "size-11" : "px-2 sm:px-3",
            i === active ? "text-accent" : "text-text-muted hover:text-text",
          )}
        >
          <Icon
            aria-hidden
            size={iconOnly ? 19 : 16}
            className={iconOnly ? undefined : "hidden min-[380px]:block"}
          />
          {iconOnly ? null : name}
        </button>
      ))}
    </div>
  );
}

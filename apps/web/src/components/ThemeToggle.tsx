import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { setThemeMode, type ThemeMode, useEffectiveTheme, useThemeMode } from "@/lib/theme-store";

const OPTIONS: { value: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { value: "system", label: "Auto", Icon: Monitor },
  { value: "light", label: "Clair", Icon: Sun },
  { value: "dark", label: "Sombre", Icon: Moon },
];

export function ThemeToggle() {
  const mode = useThemeMode();
  const effective = useEffectiveTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const TriggerIcon = effective === "dark" ? Moon : Sun;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Choisir le thème"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex size-9 items-center justify-center rounded-lg border border-bg-divider bg-bg-elevated text-text transition-colors hover:bg-bg-chip"
      >
        <TriggerIcon size={16} strokeWidth={2} />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute top-full right-0 z-30 mt-2 w-40 overflow-hidden rounded-xl border border-bg-divider bg-bg-elevated shadow-popover"
        >
          {OPTIONS.map(({ value, label, Icon }) => {
            const active = mode === value;
            return (
              <button
                key={value}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setThemeMode(value);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm transition-colors hover:bg-bg-chip ${
                  active ? "text-text" : "text-text-muted"
                }`}
              >
                <Icon size={16} strokeWidth={2} />
                <span className="flex-1">{label}</span>
                {active ? (
                  <span className="size-1.5 rounded-full bg-accent-to" aria-hidden />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

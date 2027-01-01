import { ChevronDown } from "lucide-react";
import { useId, useRef, useState } from "react";
import { ICON_SIZE } from "@/lib/icons";
import { useDismissable } from "@/lib/useDismissable";

const LETTERS = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

interface TaxonomyLetterNavProps {
  availableLetters: ReadonlySet<string>;
}

export function letterToSectionId(letter: string): string {
  return letter === "#" ? "section-num" : `section-${letter}`;
}

export function TaxonomyLetterNav({ availableLetters }: TaxonomyLetterNavProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const picker = useRef<HTMLDivElement>(null);
  useDismissable(picker, open, () => setOpen(false), {
    returnFocus: "escape",
    closeOnFocusOutside: true,
  });

  function jumpTo(letter: string) {
    const target = document.getElementById(letterToSectionId(letter));
    setOpen(false);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start" });
  }

  return (
    <nav aria-label="Navigation alphabétique" className="shrink-0 lg:min-w-0 lg:flex-1">
      <div ref={picker} className="relative lg:hidden">
        <button
          type="button"
          className="action-secondary px-3 text-base aria-expanded:bg-bg-chip-active aria-expanded:text-accent"
          aria-label="Aller à la lettre"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          disabled={availableLetters.size === 0}
          onClick={() => setOpen(!open)}
        >
          A–Z
          <ChevronDown
            aria-hidden
            size={ICON_SIZE.md}
            className={open ? "rotate-180" : undefined}
          />
        </button>
        {open && (
          <div
            id={panelId}
            className="absolute top-full right-0 mt-2 grid max-h-[50dvh] w-max grid-cols-5 overflow-y-auto rounded-card border border-bg-divider bg-bg-elevated p-2 shadow-popover min-[360px]:grid-cols-6 sm:grid-cols-9"
          >
            {LETTERS.map((letter) => (
              <button
                type="button"
                key={letter}
                disabled={!availableLetters.has(letter)}
                className="size-11 rounded-button font-semibold enabled:hover:bg-bg-chip enabled:hover:text-accent disabled:cursor-default disabled:text-text-faint"
                onClick={() => jumpTo(letter)}
              >
                {letter}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="hidden grid-cols-27 items-center text-sm lg:grid">
        {LETTERS.map((letter) =>
          availableLetters.has(letter) ? (
            <a
              key={letter}
              href={`#${letterToSectionId(letter)}`}
              className="grid h-11 place-items-center rounded-button font-semibold hover:bg-bg-chip hover:text-accent"
            >
              {letter}
            </a>
          ) : (
            <span
              key={letter}
              aria-hidden="true"
              className="text-center font-medium text-text-faint"
            >
              {letter}
            </span>
          ),
        )}
      </div>
    </nav>
  );
}

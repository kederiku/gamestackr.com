import { ChevronDown } from "lucide-react";
import { type KeyboardEvent, useId, useRef, useState } from "react";
import { ICON_SIZE } from "@/lib/icons";
import { useDismissable } from "@/lib/useDismissable";

const LETTERS = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

interface TaxonomyLetterNavProps {
  availableLetters: ReadonlySet<string>;
}

export function letterToSectionId(letter: string): string {
  return letter === "#" ? "section-num" : `section-${letter}`;
}

function navigateLetters(event: KeyboardEvent<HTMLAnchorElement | HTMLButtonElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const { currentTarget, key } = event;
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) return;
  const letters = Array.from(
    currentTarget.parentElement?.querySelectorAll<HTMLElement>("a[href], button:enabled") ?? [],
  );
  const index = letters.indexOf(currentTarget);
  const next = {
    ArrowLeft: index - 1,
    ArrowRight: index + 1,
    Home: 0,
    End: letters.length - 1,
  }[key];
  if (next === undefined) return;
  event.preventDefault();
  letters[next]?.focus();
}

export function TaxonomyLetterNav({ availableLetters }: TaxonomyLetterNavProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const picker = useRef<HTMLDivElement>(null);
  const firstLetter = LETTERS.find((letter) => availableLetters.has(letter));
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
      {firstLetter && (
        <a
          href={`#${letterToSectionId(firstLetter)}`}
          className="action-primary absolute top-2.5 right-4 z-10 opacity-0 pointer-events-none focus:opacity-100 focus:pointer-events-auto"
        >
          Aller aux résultats
        </a>
      )}
      <div ref={picker} className="relative lg:hidden">
        <button
          type="button"
          className="action-secondary px-3 text-base aria-expanded:bg-bg-chip-active aria-expanded:text-accent"
          aria-label="Aller à la lettre A–Z"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          disabled={availableLetters.size === 0}
          onClick={() => setOpen(!open)}
        >
          A–Z
          <ChevronDown aria-hidden size={ICON_SIZE.md} className="disclosure-icon" />
        </button>
        {open && (
          <div
            id={panelId}
            className="popover-in absolute top-full right-0 mt-2 grid max-h-[50dvh] w-max grid-cols-5 overflow-y-auto rounded-card border border-bg-divider bg-bg-elevated p-2 shadow-popover min-[360px]:grid-cols-6 sm:grid-cols-9"
          >
            {LETTERS.map((letter) => (
              <button
                type="button"
                key={letter}
                disabled={!availableLetters.has(letter)}
                aria-label={letter === "#" ? "# Chiffres et symboles" : undefined}
                onKeyDown={navigateLetters}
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
              aria-label={letter === "#" ? "# Chiffres et symboles" : undefined}
              onKeyDown={navigateLetters}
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

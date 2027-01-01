import { ChevronDown } from "lucide-react";
import { ICON_SIZE } from "@/lib/icons";

const LETTERS = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

interface TaxonomyLetterNavProps {
  availableLetters: ReadonlySet<string>;
}

export function letterToSectionId(letter: string): string {
  return letter === "#" ? "section-num" : `section-${letter}`;
}

export function TaxonomyLetterNav({ availableLetters }: TaxonomyLetterNavProps) {
  return (
    <nav aria-label="Navigation alphabétique" className="shrink-0 lg:min-w-0 lg:flex-1">
      <div className="relative lg:hidden">
        <select
          aria-label="Aller à la lettre"
          disabled={availableLetters.size === 0}
          className="h-11 cursor-pointer appearance-none rounded-button bg-bg-chip pr-8 pl-3 font-semibold hover:bg-bg-chip-active disabled:cursor-default disabled:opacity-50"
          value=""
          onChange={(event) => {
            const target = document.getElementById(letterToSectionId(event.currentTarget.value));
            target?.focus({ preventScroll: true });
            target?.scrollIntoView({ block: "start" });
          }}
        >
          <option value="" disabled>
            A–Z
          </option>
          {LETTERS.filter((letter) => availableLetters.has(letter)).map((letter) => (
            <option key={letter} value={letter}>
              {letter}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          size={ICON_SIZE.md}
          className="-translate-y-1/2 pointer-events-none absolute top-1/2 right-2.5 text-text-dim"
        />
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

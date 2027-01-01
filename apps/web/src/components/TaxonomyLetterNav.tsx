const LETTERS = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")];

interface TaxonomyLetterNavProps {
  /** Lettres pour lesquelles une section existe dans la page. Les autres
   *  sont rendues désactivées (cachent une promesse interactive vide). */
  availableLetters: ReadonlySet<string>;
}

/** Mappe un label de lettre vers son `id` HTML de section. `#` devient
 *  `section-num`. */
export function letterToSectionId(letter: string): string {
  return letter === "#" ? "section-num" : `section-${letter}`;
}

export function TaxonomyLetterNav({ availableLetters }: TaxonomyLetterNavProps) {
  return (
    <nav
      aria-label="Navigation alphabétique"
      className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto py-1"
    >
      {LETTERS.map((letter) => {
        const isAvailable = availableLetters.has(letter);
        if (isAvailable) {
          return (
            <a
              key={letter}
              href={`#${letterToSectionId(letter)}`}
              className="grid size-10 shrink-0 place-items-center rounded-button font-semibold text-sm text-text hover:bg-bg-chip hover:text-accent focus-visible:-outline-offset-2 xl:size-8 2xl:size-10"
            >
              {letter}
            </a>
          );
        }
        return (
          <span
            key={letter}
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center font-medium text-sm text-text-faint xl:size-8 2xl:size-10"
          >
            {letter}
          </span>
        );
      })}
    </nav>
  );
}

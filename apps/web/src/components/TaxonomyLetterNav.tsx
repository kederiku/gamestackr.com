/**
 * Barre de navigation alphabétique A-Z (+ "#" bucket) pour les pages
 * d'index taxonomies (/studios, /franchises).
 *
 * WHY : sur des listes longues (100+ entrées), naviguer par scroll est
 *   inefficace. Une rangée de lettres cliquables — pattern signature
 *   "index typographique" (Letterboxd, Spotify Library, Apple App Store
 *   foreign apps) — permet de sauter directement à la section recherchée.
 *   Combine avec la barre sticky de la page : la nav reste toujours
 *   accessible au scroll, on n'a jamais à remonter en haut.
 * STRUCTURE :
 *   - `<nav>` avec `aria-label` "Navigation alphabétique" pour les SR
 *   - 27 entrées : `#` (bucket spécial pour chiffres/symboles) puis A-Z
 *   - Lettre disponible (`availableLetters` contient la lettre) :
 *     rendue comme `<a href="#section-X">` cliquable. Le scroll-padding-top
 *     global de 120px (cf. globals.css:131) gère l'offset sous la sticky bar.
 *   - Lettre non-disponible : `<span aria-hidden>` en text-faint, pas
 *     interactive (évite de promettre une nav qui ne fait rien).
 *   - Layout responsive : sur mobile, le wrapper parent doit autoriser
 *     `overflow-x-auto` (la nav rendue ici est `flex-wrap`-friendly).
 * USAGE :
 *   <TaxonomyLetterNav availableLetters={new Set(grouped.map(g => g.letter))} />
 * EDGE : le bucket "#" est mappé à `id="section-num"` dans les LetterSection
 *   (`section-#` casserait `querySelector` car `#` n'est pas un caractère
 *   valide en CSS selector sans escape, et `<a href="##">` ne route pas).
 * DEPS : pas de hook externe — pur composant de présentation.
 */

const LETTERS = [
  "#",
  ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""),
];

interface TaxonomyLetterNavProps {
  /** Lettres pour lesquelles une section existe dans la page. Les autres
   *  sont rendues désactivées (cachent une promesse interactive vide). */
  availableLetters: ReadonlySet<string>;
}

/** Mappe un label de lettre vers son `id` HTML de section. `#` devient
 *  `section-num` — voir la note `EDGE` du composant. */
export function letterToSectionId(letter: string): string {
  return letter === "#" ? "section-num" : `section-${letter}`;
}

export function TaxonomyLetterNav({ availableLetters }: TaxonomyLetterNavProps) {
  return (
    <nav
      aria-label="Navigation alphabétique"
      className="no-scrollbar flex shrink-0 items-center gap-0.5 overflow-x-auto"
    >
      {LETTERS.map((letter) => {
        const isAvailable = availableLetters.has(letter);
        if (isAvailable) {
          return (
            <a
              key={letter}
              href={`#${letterToSectionId(letter)}`}
              className="flex size-7 shrink-0 items-center justify-center rounded-md font-medium font-mono text-[12px] text-text-muted transition-colors hover:bg-bg-chip hover:text-text focus-visible:outline-none focus-visible:bg-bg-chip focus-visible:ring-2 focus-visible:ring-accent-to/40"
            >
              {letter}
            </a>
          );
        }
        return (
          <span
            key={letter}
            aria-hidden="true"
            className="flex size-7 shrink-0 items-center justify-center font-medium font-mono text-[12px] text-text-faint"
          >
            {letter}
          </span>
        );
      })}
    </nav>
  );
}

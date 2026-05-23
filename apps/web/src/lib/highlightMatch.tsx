import { Fragment, type ReactNode } from "react";

/** Découpe un texte en segments {matched, unmatched} pour rendre les
 *  parties qui matchent la query en surbrillance (pattern Algolia /
 *  Notion / VSCode command palette).
 *
 *  - Case-insensitive (icontains côté backend, on aligne ici).
 *  - Insensible aux diacritiques (`Élden` matche `elden`) via normalize NFD.
 *  - Plusieurs occurrences supportées (`witcher` dans "Witcher 3 Witcher Wild").
 *  - Si query vide ou pas de match → renvoie le texte brut tel quel.
 *
 *  Retourne un `ReactNode` pour pouvoir wrapper les matches dans un
 *  `<mark>` stylé (pas de rendu HTML brut, anti-XSS naturel).
 */
export function highlightMatch(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;

  const normalize = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "");

  const haystack = normalize(text);
  const needle = normalize(q);
  if (!haystack.includes(needle)) return text;

  // Recherche toutes les occurrences pour découper le texte. On opère
  // sur la version normalisée pour trouver les positions, mais on slice
  // le texte original pour préserver les majuscules / accents au rendu.
  const segments: Array<{ text: string; matched: boolean }> = [];
  let cursor = 0;
  while (cursor < haystack.length) {
    const found = haystack.indexOf(needle, cursor);
    if (found === -1) {
      segments.push({ text: text.slice(cursor), matched: false });
      break;
    }
    if (found > cursor) {
      segments.push({ text: text.slice(cursor, found), matched: false });
    }
    segments.push({
      text: text.slice(found, found + needle.length),
      matched: true,
    });
    cursor = found + needle.length;
  }

  return (
    <>
      {segments.map((seg, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: segments are positional and stable per render
        <Fragment key={i}>
          {seg.matched ? (
            <mark className="-mx-0.5 rounded-sm bg-accent-to/15 px-0.5 font-semibold text-accent-to">
              {seg.text}
            </mark>
          ) : (
            seg.text
          )}
        </Fragment>
      ))}
    </>
  );
}

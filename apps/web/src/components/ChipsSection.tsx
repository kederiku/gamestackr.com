import { Chip } from "./Chip";

/** Forme minimale attendue pour chaque chip. Le générique `T` permet aux
 *  callers de passer des items enrichis (ex: avec un `slug`) que `getHref`
 *  consomme directement, sans relâcher le typage côté caller. */
interface ChipItem {
  /** Identifiant stable utilisé comme key React. */
  id: number | string;
  label: string;
}

interface ChipsSectionProps<T extends ChipItem = ChipItem> {
  /** Titre affiché en majuscules au-dessus des chips. */
  title: string;
  /** Items à rendre. Le composant ne rend RIEN si la liste est vide. */
  items: T[];
  /** Si fourni, chaque chip devient un vrai lien `<Link to={getHref(item)}>` —
   *  ouvre en nouvel onglet via middle-click et SEO-friendly. Préféré quand le
   *  click pointe vers une URL. */
  getHref?: (item: T) => string;
  /** Fallback si pas de `getHref` — chip rendu en bouton, click déclenche
   *  ce callback. Pour les actions UI qui ne sont pas une navigation. */
  onSelect?: (item: T) => void;
}

/** Section "label + ligne de chips" utilisée sur la fiche détail d'un jeu
 * pour Genres / Franchises / Tags / Studios / Publishers. Évite de
 * dupliquer le même header + flex wrap + map(Chip) cinq fois.
 */
export function ChipsSection<T extends ChipItem = ChipItem>({
  title,
  items,
  getHref,
  onSelect,
}: ChipsSectionProps<T>) {
  if (items.length === 0) return null;
  return (
    <section>
      <h2 className="mb-2 font-semibold text-text-muted text-xs uppercase tracking-wider">
        {title}
      </h2>
      <div className="flex flex-wrap gap-2">
        {items.map((item) =>
          getHref ? (
            <Chip key={item.id} label={item.label} to={getHref(item)} />
          ) : (
            <Chip
              key={item.id}
              label={item.label}
              onClick={onSelect ? () => onSelect(item) : undefined}
            />
          ),
        )}
      </div>
    </section>
  );
}

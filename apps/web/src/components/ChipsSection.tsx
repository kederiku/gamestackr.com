import { Chip } from "./Chip";

interface ChipItem {
  /** Identifiant stable utilisé comme key React. */
  id: number | string;
  label: string;
}

interface ChipsSectionProps {
  /** Titre affiché en majuscules au-dessus des chips. */
  title: string;
  /** Items à rendre. Le composant ne rend RIEN si la liste est vide. */
  items: ChipItem[];
  /** Click sur un chip — typiquement navigation vers /browse?... */
  onSelect?: (item: ChipItem) => void;
}

/** Section "label + ligne de chips" utilisée sur la fiche détail d'un jeu
 * pour Genres / Franchises / Tags / Studios / Publishers. Évite de
 * dupliquer le même header + flex wrap + map(Chip) cinq fois.
 */
export function ChipsSection({ title, items, onSelect }: ChipsSectionProps) {
  if (items.length === 0) return null;
  return (
    <section className="mt-5">
      <h2 className="mb-2 font-semibold text-text-muted text-xs uppercase tracking-wider">
        {title}
      </h2>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Chip
            key={item.id}
            label={item.label}
            onClick={onSelect ? () => onSelect(item) : undefined}
          />
        ))}
      </div>
    </section>
  );
}

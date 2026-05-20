import { cn } from "@/lib/cn";
import { colorFromString } from "@/lib/colors";

type AspectRatio = "portrait" | "landscape" | "square";

interface PlaceholderImageProps {
  slug: string;
  name: string;
  aspectRatio?: AspectRatio;
  className?: string;
  /** Rendu :
   *  - "name" (default) : nom complet du jeu centré (cards).
   *  - "initial" : 1ère lettre majuscule uniquement (icônes 40×40 etc.). */
  variant?: "name" | "initial";
}

const ASPECT_CLASSES: Record<AspectRatio, string> = {
  portrait: "aspect-[2/3]",
  landscape: "aspect-[16/9]",
  square: "aspect-square",
};

/**
 * Placeholder visuel quand un jeu n'a pas d'asset utilisable.
 *
 * WHY : alternative à un grey box vide, un broken image icon, ou un alt text
 *   solitaire. Couleur dérivée déterministiquement du slug via
 *   `colorFromString` (hash FNV-1a → hue HSL) → chaque jeu a un placeholder
 *   unique MAIS stable : reload = même couleur, autres devices = même
 *   couleur. Plus engageant qu'un grey rectangle. Pattern Letterboxd posters
 *   manquants / Steam library shelf vide.
 * STRUCTURE :
 *   - Div avec `linear-gradient(135deg, fromColor 0%, toColor 100%)` inline
 *     (couleurs calculées, pas exprimables en Tailwind)
 *   - Variant "name" : nom complet centré (cards portrait 2:3 — assez de
 *     place pour 1-2 lignes de texte)
 *   - Variant "initial" : première lettre majuscule uniquement (icônes 40×40
 *     comme dans `PlaylistAccordion` mode game — pas la place pour le nom)
 *   - `[\p{L}\p{N}]` regex Unicode : skip espaces/punctuation pour trouver
 *     la première lettre/chiffre signifiant (ex: "The Witcher 3" → "T" ;
 *     "« Hadès »" → "H" pas "«")
 *   - Fallback "?" si le nom n'a aucun caractère alpha-num
 * USAGE : déclenché automatiquement par `GameImage` si aucun asset matché.
 *   Rarement appelé directement par les composants featurés.
 * DEPS : `colorFromString` (lib/colors), `cn`.
 */
export function PlaceholderImage({
  slug,
  name,
  aspectRatio = "portrait",
  className,
  variant = "name",
}: PlaceholderImageProps) {
  const colors = colorFromString(slug);
  // Première lettre alpha-num majuscule (saute les espaces / chars spéciaux
  // type "The ..."). Fallback "?" si le nom est vide.
  const initial = (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();

  return (
    <div
      className={cn("overflow-hidden rounded-lg", ASPECT_CLASSES[aspectRatio], className)}
      style={{
        background: `linear-gradient(135deg, ${colors.from} 0%, ${colors.to} 100%)`,
      }}
    >
      <div className="flex size-full items-center justify-center p-3">
        {variant === "initial" ? (
          <span className="text-shadow-card font-bold text-base text-white leading-none">
            {initial}
          </span>
        ) : (
          <span className="text-shadow-card text-center font-bold text-lg text-white">
            {name}
          </span>
        )}
      </div>
    </div>
  );
}

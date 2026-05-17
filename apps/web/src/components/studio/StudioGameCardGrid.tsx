import type { components } from "@gamestackr/api-types";
import { Link } from "react-router";
import { GameImage } from "@/components/GameImage";

type Asset = components["schemas"]["Asset"];

interface StudioGameCardGridProps {
  slug: string;
  name: string;
  assets?: Asset[];
  year?: number | null;
}

/** Variante de GameCardGrid pour la fiche studio : ajoute un badge année
 *  en overlay bottom-left sur la cover. Donne un signal temporel immédiat
 *  quand on scanne une grille de 50+ jeux. Le reste du look (portrait 2/3,
 *  hover lift, ring accent) reste identique à GameCardGrid pour cohérence. */
export function StudioGameCardGrid({
  slug,
  name,
  assets,
  year,
}: StudioGameCardGridProps) {
  return (
    <Link
      to={`/games/${slug}`}
      className="group/card block transition-transform duration-200 hover:-translate-y-1"
    >
      <div className="relative overflow-hidden rounded-lg transition-shadow duration-200 group-hover/card:shadow-2xl group-hover/card:shadow-accent-to/20 group-hover/card:ring-2 group-hover/card:ring-accent-to/40">
        <GameImage slug={slug} name={name} assets={assets} aspectRatio="portrait" />
        {/* Badge année en overlay bottom-left. `tabular-nums` pour
         *  alignement, `backdrop-blur` pour rester lisible sur cover
         *  claire ou sombre. `aria-hidden` car l'année est aussi dans
         *  le nom du jeu / fiche détail pour les lecteurs d'écran. */}
        {year ? (
          <span
            aria-hidden="true"
            className="absolute bottom-1.5 left-1.5 rounded-md bg-black/60 px-1.5 py-0.5 font-medium text-[10px] text-white tabular-nums backdrop-blur-sm"
          >
            {year}
          </span>
        ) : null}
      </div>
      <p className="mt-2 line-clamp-2 font-medium text-sm text-text">{name}</p>
    </Link>
  );
}

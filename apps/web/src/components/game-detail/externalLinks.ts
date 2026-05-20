/**
 * Mappings UI pour `GameExternalLinkKindEnum` — labels FR + icônes lucide.
 *
 * WHY : extrait de `GameMetaSidebar.tsx` pour réutilisation potentielle
 *   (autres composants ayant besoin de rendre des liens externes de jeu)
 *   et pour séparer la donnée du composant. Le mapping doit rester
 *   exhaustif sur tous les kinds de l'enum backend ; si l'API en ajoute
 *   un nouveau, TypeScript râle ici (Record<Enum, ...>) avant l'UI.
 * STRUCTURE :
 *   - `EXTERNAL_LINK_LABELS` : libellés courts FR par kind
 *   - `EXTERNAL_LINK_ICONS` : composant icône lucide par kind
 *
 * CHOIX D'ICÔNES : les boutiques (Steam/Epic/GOG) partagent un `ShoppingBag`
 *   générique (lucide n'a pas de logos brand). Les consoles (Nintendo/PS/Xbox)
 *   partagent `Gamepad2`. Les ressources éditoriales (Wikipedia, IGDB,
 *   official) ont des icônes spécifiques.
 */

import type { components } from "@gamestackr/api-types";
import {
  BookOpen,
  Database,
  ExternalLink,
  Gamepad2,
  Globe,
  ShoppingBag,
} from "lucide-react";

type ExternalLinkKind = components["schemas"]["GameExternalLinkKindEnum"];

export const EXTERNAL_LINK_LABELS: Record<ExternalLinkKind, string> = {
  STEAM: "Steam",
  EPIC: "Epic Games",
  GOG: "GOG",
  NINTENDO: "Nintendo eShop",
  PLAYSTATION: "PlayStation Store",
  XBOX: "Xbox / Microsoft Store",
  WIKIPEDIA: "Wikipédia",
  IGDB: "IGDB",
  OFFICIAL: "Site officiel",
  OTHER: "Lien externe",
};

export const EXTERNAL_LINK_ICONS: Record<ExternalLinkKind, typeof ExternalLink> = {
  STEAM: ShoppingBag,
  EPIC: ShoppingBag,
  GOG: ShoppingBag,
  NINTENDO: Gamepad2,
  PLAYSTATION: Gamepad2,
  XBOX: Gamepad2,
  WIKIPEDIA: BookOpen,
  IGDB: Database,
  OFFICIAL: Globe,
  OTHER: ExternalLink,
};

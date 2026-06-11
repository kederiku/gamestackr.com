/**
 * Icônes lucide pour `GameExternalLinkKindEnum` — pendant web des libellés
 * FR partagés `EXTERNAL_LINK_LABELS` (`@gamestackr/utils`).
 *
 * WHY : seuls les libellés sont mutualisables web/mobile ; les icônes
 *   dépendent de la plateforme (lucide-react ici, lucide-react-native côté
 *   mobile) et restent donc co-localisées avec les composants. Le mapping
 *   doit rester exhaustif sur tous les kinds de l'enum backend ; si l'API
 *   en ajoute un nouveau, TypeScript râle ici (Record<Enum, ...>) avant l'UI.
 *
 * CHOIX D'ICÔNES : les boutiques (Steam/Epic/GOG) partagent un `ShoppingBag`
 *   générique (lucide n'a pas de logos brand). Les consoles (Nintendo/PS/Xbox)
 *   partagent `Gamepad2`. Les ressources éditoriales (Wikipedia, IGDB,
 *   official) ont des icônes spécifiques.
 */

import type { ExternalLinkKind } from "@gamestackr/utils";
import { BookOpen, Database, ExternalLink, Gamepad2, Globe, ShoppingBag } from "lucide-react";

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

import { formatDistanceToNow, parseISO } from "date-fns";
import { fr } from "date-fns/locale";

/**
 * Format relatif d'une date ISO en français — "il y a 2 jours", "il y a 1 mois".
 *
 * WHY : wrapper minimal autour de `date-fns/formatDistanceToNow` avec locale
 *   FR + suffixe ajouté. Centralisé pour rester cohérent partout (vs réimporter
 *   `parseISO` + `formatDistanceToNow` + locale dans chaque composant).
 * EDGE : si `iso` est undefined ou parsable → retourne `""` (composant peut
 *   omettre l'affichage de la date sans guard supplémentaire).
 * DEPS : `date-fns` + `date-fns/locale/fr`.
 */
export function formatRelative(iso: string | undefined): string {
  if (!iso) return "";
  try {
    return formatDistanceToNow(parseISO(iso), { addSuffix: true, locale: fr });
  } catch {
    return "";
  }
}

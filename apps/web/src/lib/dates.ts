import { formatDistanceToNow, parseISO } from "date-fns";
import { fr } from "date-fns/locale";

/** Format relatif d'une date ISO ("il y a 2 jours") en français. */
export function formatRelative(iso: string | undefined): string {
  if (!iso) return "";
  try {
    return formatDistanceToNow(parseISO(iso), { addSuffix: true, locale: fr });
  } catch {
    return "";
  }
}

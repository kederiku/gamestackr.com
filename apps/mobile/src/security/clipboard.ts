/**
 * Copie dans le presse-papier — best-effort.
 *
 * `expo-clipboard` n'est PAS installé dans ce projet (cf. notes de livraison).
 * On tente un chargement paresseux : si le module est présent un jour, la copie
 * fonctionne sans changement de code ; sinon `copyText` renvoie `false` et l'UI
 * retombe sur du texte sélectionnable (long-press natif pour copier).
 *
 * Aucune dépendance ajoutée ici — le `require` est gardé et silencieux.
 */

interface ClipboardModule {
  setStringAsync: (value: string) => Promise<boolean>;
}

let cached: ClipboardModule | null | undefined;

function loadClipboard(): ClipboardModule | null {
  if (cached !== undefined) return cached;
  try {
    // require dynamique : si le paquet est absent, on capture l'erreur et on
    // bascule en mode "texte sélectionnable" sans jamais throw.
    // biome-ignore lint/suspicious/noExplicitAny: chargement optionnel d'un module non typé
    const mod = require("expo-clipboard") as any;
    cached = mod?.setStringAsync ? (mod as ClipboardModule) : null;
  } catch {
    cached = null;
  }
  return cached;
}

/** Indique si une copie programmatique est possible sur ce build. */
export function canCopy(): boolean {
  return loadClipboard() !== null;
}

/** Copie `value`. Renvoie `true` si la copie a réussi, `false` sinon. */
export async function copyText(value: string): Promise<boolean> {
  const mod = loadClipboard();
  if (!mod) return false;
  try {
    await mod.setStringAsync(value);
    return true;
  } catch {
    return false;
  }
}

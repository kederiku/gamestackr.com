/** Hash FNV-1a stable d'une chaîne. */
function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Génère une paire de couleurs HSL stables à partir d'une chaîne. */
export function colorFromString(input: string): { from: string; to: string } {
  const hue = fnv1a(input) % 360;
  return {
    from: `hsl(${hue}, 65%, 25%)`,
    to: `hsl(${(hue + 30) % 360}, 55%, 45%)`,
  };
}

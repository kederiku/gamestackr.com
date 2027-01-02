import { useId } from "react";

interface HoneypotFieldProps {
  value: string;
  onChange: (value: string) => void;
}

/**
 * Champ anti-spam « website » — leurre invisible pour les bots.
 *
 * WHY : l'API rejette silencieusement toute soumission feedback dont `website`
 *   est non vide (cf. apps/feedback/spam.py côté API). Un humain ne voit
 *   jamais ce champ ; un bot qui remplit mécaniquement tous les inputs s'y
 *   fait prendre.
 * STRUCTURE : conteneur positionné HORS viewport (`absolute left-[-9999px]` —
 *   PAS `display:none`, que certains bots détectent) + `aria-hidden` (invisible
 *   aux lecteurs d'écran) ; input `tabIndex={-1}` (inatteignable au clavier) +
 *   `autoComplete="off"` (le navigateur ne le remplit pas) + label off-screen.
 * USAGE : à poser DANS le `<form>` (parent positionné `relative` recommandé) ;
 *   la valeur contrôlée est envoyée telle quelle dans le payload (`website`).
 */
export function HoneypotField({ value, onChange }: HoneypotFieldProps) {
  const id = useId();
  return (
    <div inert aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden">
      <label htmlFor={id}>Ne pas remplir ce champ</label>
      <input
        id={id}
        type="text"
        name="website"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
      />
    </div>
  );
}

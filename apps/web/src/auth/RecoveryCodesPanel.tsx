import { AlertTriangle, Check, Copy } from "lucide-react";
import { useState } from "react";

interface RecoveryCodesPanelProps {
  codes: string[];
}

/**
 * Affichage des codes de secours 2FA — montrés UNE SEULE fois.
 *
 * WHY : après l'activation 2FA ou une régénération, le serveur renvoie une
 *   liste de codes de récupération qu'on ne pourra PLUS jamais réafficher.
 *   On les présente avec un avertissement explicite + un bouton « Copier »
 *   pour que l'utilisateur les sauvegarde immédiatement.
 * STRUCTURE : encart d'avertissement + grille mono des codes + bouton copier
 *   (feedback visuel « Copié » 2 s). Pas de re-fetch possible côté serveur.
 */
export function RecoveryCodesPanel({ codes }: RecoveryCodesPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard indisponible (permissions / contexte non sécurisé) — non
      // bloquant : les codes restent visibles à l'écran pour copie manuelle.
    }
  };

  return (
    <div className="rounded-card border border-amber-300/30 bg-amber-300/[0.06] p-4">
      <div className="flex items-start gap-2.5">
        <AlertTriangle
          size={18}
          strokeWidth={2}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-amber-300"
        />
        <p className="text-sm text-text">
          Conserve ces codes de secours dans un endroit sûr. Ils permettent de te connecter si tu
          perds ton téléphone. <strong className="text-text">Ils ne seront plus affichés.</strong>
        </p>
      </div>

      <ul className="mt-4 grid grid-cols-2 gap-2 font-mono text-sm text-text">
        {codes.map((code) => (
          <li key={code} className="rounded-button bg-bg-card px-3 py-2 text-center tracking-wide">
            {code}
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={handleCopy}
        className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-button border border-bg-divider bg-bg-card px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip"
      >
        {copied ? (
          <Check size={15} strokeWidth={2} aria-hidden="true" className="text-green-400" />
        ) : (
          <Copy size={15} strokeWidth={2} aria-hidden="true" />
        )}
        <span>{copied ? "Copié" : "Copier les codes"}</span>
      </button>
    </div>
  );
}

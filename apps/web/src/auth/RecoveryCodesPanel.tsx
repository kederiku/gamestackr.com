import { AlertTriangle, Check, Copy, Download } from "lucide-react";
import { useState } from "react";
import { ICON_SIZE } from "@/lib/icons";

interface RecoveryCodesPanelProps {
  codes: string[];
  /** Si fourni, affiche un bouton secondaire "Télécharger (.txt)". Le handler
   *  Blob reste dans le parent pour ne pas coupler ce panel à l'API Blob. */
  onDownload?: () => void;
}

/**
 * Affichage des codes de secours 2FA — montrés UNE SEULE fois.
 *
 * WHY : après l'activation 2FA ou une régénération, le serveur renvoie une
 *   liste de codes de récupération qu'on ne pourra PLUS jamais réafficher.
 *   On les présente avec un avertissement explicite + un bouton « Copier »
 *   pour que l'utilisateur les sauvegarde immédiatement. Si `onDownload` est
 *   fourni (setup dialog + dialog de régénération), un bouton « Télécharger
 *   (.txt) » secondaire est affiché comme alternative clipboard.
 * STRUCTURE : encart d'avertissement + grille mono des codes + boutons copier
 *   (feedback visuel « Copié » 2 s) + télécharger optionnel. Pas de re-fetch
 *   possible côté serveur.
 */
export function RecoveryCodesPanel({ codes, onDownload }: RecoveryCodesPanelProps) {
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
    <div className="rounded-card border border-warning/30 bg-warning/[0.06] p-4">
      <div className="flex items-start gap-2.5">
        <AlertTriangle
          size={ICON_SIZE.lg}
          strokeWidth={2}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-status-warning"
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

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-10 items-center gap-1.5 rounded-button border border-bg-divider bg-bg-card px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip"
        >
          {copied ? (
            <Check
              size={ICON_SIZE.sm}
              strokeWidth={2}
              aria-hidden="true"
              className="text-status-success"
            />
          ) : (
            <Copy size={ICON_SIZE.sm} strokeWidth={2} aria-hidden="true" />
          )}
          <span>{copied ? "Copié" : "Copier les codes"}</span>
        </button>

        {onDownload ? (
          <button
            type="button"
            onClick={onDownload}
            className="inline-flex h-10 items-center gap-1.5 rounded-button border border-bg-divider bg-bg-card px-4 font-medium text-sm text-text-muted transition-colors hover:bg-bg-chip hover:text-text"
          >
            <Download size={ICON_SIZE.sm} strokeWidth={2} aria-hidden="true" />
            <span>Télécharger (.txt)</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

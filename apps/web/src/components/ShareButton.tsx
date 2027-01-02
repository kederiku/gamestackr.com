import { Check, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";

interface ShareButtonProps {
  /** URL absolue à partager (canonical de la page). */
  url: string;
  /** Titre pour l'API Web Share native. */
  title: string;
  /** Texte d'accompagnement pour l'API Web Share native. */
  text?: string;
  className?: string;
}

/**
 * Bouton « Partager » — utilise l'API Web Share native si dispo (mobile,
 * Safari, Chrome récent), sinon copie le lien dans le presse-papier avec un
 * toast de confirmation. Aucun backend : juste l'URL canonique + métadonnées.
 */
export function ShareButton({ url, title, text, className }: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  const onClick = async () => {
    // Web Share API (navigateurs compatibles) — ouvre la feuille de partage OS.
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // L'utilisateur a annulé la feuille de partage — pas une erreur.
        return;
      }
    }
    // Fallback : copie du lien.
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Lien copié dans le presse-papier");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Impossible de copier le lien");
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={copied ? "Lien copié" : "Partager"}
      className={cn("action-secondary px-4", className)}
    >
      {copied ? (
        <Check size={14} strokeWidth={2} aria-hidden="true" />
      ) : (
        <Share2 size={14} strokeWidth={2} aria-hidden="true" />
      )}
      <span>{copied ? "Copié" : "Partager"}</span>
    </button>
  );
}

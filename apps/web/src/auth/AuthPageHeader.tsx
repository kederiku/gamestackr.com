import type { LucideIcon } from "lucide-react";
import { ICON_SIZE } from "@/lib/icons";

interface AuthPageHeaderProps {
  /** Icône contextuelle (Gamepad2 pour login/register, MailCheck pour verifier-email, etc.). */
  icon: LucideIcon;
  /** Titre principal affiché en h1. */
  title: string;
  /** Sous-titre descriptif affiché sous le titre. */
  subtitle: string;
  /** Eyebrow optionnel au-dessus du titre (ex. indicateur d'étape "Étape 1 sur 2"). */
  eyebrow?: string;
}

/**
 * En-tête partagé des pages auth (login, register, verifier-email,
 * mot-de-passe-oublie, TwoFactorStep).
 *
 * WHY : factorise le badge icône, le h1 et le sous-titre qui étaient dupliqués
 *   à l'identique sur les 4 pages auth + TwoFactorStep. Un changement
 *   d'espacement ou d'icône n'impacte plus qu'un seul endroit.
 * STRUCTURE : badge icône rounded-modal bg-bg-elevated + h1 + p.
 *   Si `eyebrow` est fourni, il est affiché au-dessus du badge avec la
 *   utility `.eyebrow` du design system (mono uppercase text-dim).
 */
export function AuthPageHeader({ icon: Icon, title, subtitle, eyebrow }: AuthPageHeaderProps) {
  return (
    <div className="mb-8 flex flex-col items-center">
      {eyebrow ? <p className="eyebrow mb-4 text-center">{eyebrow}</p> : null}
      <div className="mb-3 flex size-16 items-center justify-center rounded-modal bg-bg-elevated">
        <Icon size={ICON_SIZE.hero} className="text-accent-to" strokeWidth={2} aria-hidden="true" />
      </div>
      <h1 className="font-bold text-2xl text-text sm:text-3xl">{title}</h1>
      <p className="mt-2 text-center text-sm text-text-muted">{subtitle}</p>
    </div>
  );
}

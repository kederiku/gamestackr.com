import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Brand } from "@/components/Brand";
import { cn } from "@/lib/cn";
import { ICON_SIZE } from "@/lib/icons";

/** Les quatre parcours publics d’authentification vivent hors du shell du site. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <main
      id="contenu"
      tabIndex={-1}
      className="grid min-h-svh bg-bg text-text lg:grid-cols-[minmax(30rem,45%)_1fr]"
    >
      <div className="mx-auto w-full min-w-0 max-w-[30rem] self-center px-5 py-5 sm:px-10">
        <Link
          to="/"
          aria-label="GameStackr — retour à l'accueil"
          className="mb-6 inline-flex min-h-11 items-center [@media(min-height:50rem)]:mb-10"
        >
          <Brand />
        </Link>
        {children}
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none hidden bg-bg-card bg-[url('/art/vista-1280.webp')] bg-cover bg-[position:85%_center] lg:block"
      />
    </main>
  );
}

interface AuthHeadingProps {
  title: string;
  subtitle?: string;
  step?: 1 | 2;
}

export function AuthHeading({ title, subtitle, step }: AuthHeadingProps) {
  return (
    <div className="mb-6">
      {step ? (
        <p className="eyebrow mb-2 flex items-center gap-2 text-accent">
          <span aria-hidden="true" className="flex gap-1">
            <span className="h-1 w-6 rounded-pill bg-accent" />
            <span
              className={cn("h-1 w-6 rounded-pill", step === 2 ? "bg-accent" : "bg-bg-divider")}
            />
          </span>
          Étape {step} sur 2
        </p>
      ) : null}
      <h1 className="h-display-lg text-balance">{title}</h1>
      {subtitle ? (
        <p className="mt-3 text-pretty text-sm text-text-muted leading-relaxed [overflow-wrap:anywhere]">
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}

interface AuthCodeActionsProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  cooldown?: number;
  pending?: boolean;
  sent?: boolean;
}

export function AuthCodeActions({
  label,
  onClick,
  disabled,
  cooldown = 0,
  pending,
  sent,
}: AuthCodeActionsProps) {
  return (
    <div className="mt-3 flex flex-col items-center text-sm">
      <button
        type="button"
        onClick={onClick}
        aria-busy={pending || undefined}
        aria-label={pending ? label : undefined}
        disabled={disabled || pending || cooldown > 0}
        className="inline-flex min-h-11 items-center gap-2 font-medium text-accent underline-offset-4 enabled:hover:underline disabled:text-text-dim"
      >
        {pending ? "Envoi du code…" : label}
        {cooldown > 0 ? (
          <span className="text-meta rounded-pill bg-bg-chip px-2 py-0.5">{cooldown} s</span>
        ) : null}
      </button>
      {sent ? (
        <p role="status" className="mb-1 text-center text-pretty text-sm text-status-success">
          Si un compte est associé à cette adresse, tu recevras un code par e-mail.
        </p>
      ) : null}
      <Link
        to="/login"
        className="inline-flex min-h-11 items-center gap-1 text-text-muted hover:text-text"
      >
        <ChevronLeft size={ICON_SIZE.sm} aria-hidden="true" />
        Retour à la connexion
      </Link>
    </div>
  );
}

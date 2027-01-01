import type { ReactNode } from "react";
import { Link } from "react-router";
import { Brand } from "@/components/Brand";

/** Les quatre parcours publics d’authentification vivent hors du shell du site. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-svh bg-bg text-text lg:grid-cols-[minmax(30rem,45%)_1fr]">
      <div className="mx-auto w-full min-w-0 max-w-[30rem] self-center px-5 py-8 sm:px-10 sm:py-12">
        <Link
          to="/"
          aria-label="GameStackr — retour à l'accueil"
          className="mb-8 inline-flex min-h-11 items-center sm:mb-12"
        >
          <Brand />
        </Link>
        {children}
      </div>
      <div
        aria-hidden="true"
        className="art-vista pointer-events-none hidden bg-bg-card lg:block"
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
      <h1 className="h-display-lg text-balance">{title}</h1>
      {subtitle ? (
        <p className="mt-3 text-pretty text-sm text-text-muted leading-relaxed [overflow-wrap:anywhere]">
          {step ? <span className="font-medium text-text">Étape {step} sur 2. </span> : null}
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}

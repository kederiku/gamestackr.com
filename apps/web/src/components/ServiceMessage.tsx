import type { ReactNode } from "react";

interface ServiceMessageProps {
  title: string;
  description: string;
  children: ReactNode;
}

/** Erreurs de page entière, avec une action qui reste disponible sans illustration. */
export function ServiceMessage({ title, description, children }: ServiceMessageProps) {
  return (
    <div className="page-shell grid min-h-[65svh] max-w-6xl content-center gap-8 py-10 md:grid-cols-2 md:items-center md:gap-12">
      <div>
        <div role="alert">
          <h1 className="h-display-xl">{title}</h1>
          <p className="mt-4 max-w-md text-pretty text-text-muted leading-relaxed">{description}</p>
        </div>
        <div className="mt-7 flex flex-wrap gap-3 *:w-full sm:*:w-auto">{children}</div>
      </div>
      <div
        aria-hidden="true"
        className="row-start-1 aspect-[2/1] rounded-card bg-bg-card bg-[url('/art/orbit-720.webp')] bg-cover bg-[position:75%_center] md:col-start-2 md:aspect-[4/3]"
      />
    </div>
  );
}

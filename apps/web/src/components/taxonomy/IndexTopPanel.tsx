import { Children, type ReactNode } from "react";

/** Classement du plus grand nombre de jeux au plus petit. */
export function IndexTopPanel({ children }: { children: ReactNode }) {
  return (
    <section className="page-shell mt-8" aria-labelledby="top-title">
      <h2 id="top-title" className="h-display-lg mb-4">
        Les plus prolifiques
      </h2>
      <ol className="grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3 xl:gap-x-10">
        {Children.map(children, (card, index) => (
          <li className="flex min-w-0 items-center gap-3 border-bg-divider border-b py-1">
            <span
              className="h-display w-7 shrink-0 text-2xl text-accent tabular-nums"
              aria-hidden="true"
            >
              {String(index + 1).padStart(2, "0")}
            </span>
            {card}
          </li>
        ))}
      </ol>
    </section>
  );
}

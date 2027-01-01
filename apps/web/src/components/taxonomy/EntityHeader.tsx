import type { ReactNode } from "react";
import { TaxonomyMark } from "./TaxonomyMark";

/** Sur téléphone, seules la marque et le titre se partagent la première ligne. */
export function EntityHeader({
  name,
  logo,
  children,
}: {
  name: string;
  logo?: string | null;
  children: ReactNode;
}) {
  return (
    <header className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 wrap-anywhere sm:gap-x-6">
      <TaxonomyMark
        name={name}
        logo={logo}
        hero
        className="size-14 text-3xl sm:row-span-2 sm:size-28 sm:self-start sm:text-6xl"
      />
      <h1 className="h-display-xl sm:self-end">{name}</h1>
      <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:self-start">
        {children}
      </div>
    </header>
  );
}

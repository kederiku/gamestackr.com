import { useState } from "react";
import { cn } from "@/lib/cn";

interface TaxonomyMarkProps {
  name: string;
  logo?: string | null;
  hero?: boolean;
  logoOnly?: boolean;
  className?: string;
}

/** Le nom est toujours affiché à côté. Une initiale remplace aussi les logos indisponibles. */
export function TaxonomyMark({
  name,
  logo,
  hero = false,
  logoOnly = false,
  className,
}: TaxonomyMarkProps) {
  const [failed, setFailed] = useState<string>();
  if (logoOnly && (!logo || failed === logo)) return null;
  const initial = (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 grid-cols-1 grid-rows-1 place-items-center overflow-hidden rounded-button border border-bg-divider bg-bg-elevated font-display font-bold text-accent",
        hero ? "size-20 rounded-card text-5xl sm:size-36 sm:text-7xl" : "size-11 text-2xl",
        className,
      )}
    >
      {logo && failed !== logo ? (
        <img
          src={logo}
          alt=""
          className="size-full bg-text object-contain p-[10%]"
          loading={hero ? "eager" : "lazy"}
          fetchPriority={hero ? "high" : "auto"}
          onError={() => setFailed(logo)}
        />
      ) : (
        initial
      )}
    </span>
  );
}

import { pluralize } from "@gamestackr/utils";
import { Link } from "react-router";
import { TaxonomyMark } from "./TaxonomyMark";

interface RankedLinkProps {
  to: string;
  title: string;
  logo?: string | null;
  subtitle?: string | null;
  count: number;
}

export function RankedLink({ to, title, logo, subtitle, count }: RankedLinkProps) {
  return (
    <Link
      to={to}
      className="group flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-button py-2"
    >
      <TaxonomyMark name={title} logo={logo} logoOnly />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 wrap-anywhere font-semibold text-sm group-hover:text-accent sm:text-base">
          {title}
        </p>
        {subtitle ? <p className="mt-1 truncate text-text-muted text-xs">{subtitle}</p> : null}
      </div>
      <div className="flex flex-col items-end">
        <span className="font-semibold text-lg tabular-nums">{count}</span>
        <span className="text-text-dim text-xs">{pluralize(count, "jeu", "jeux")}</span>
      </div>
    </Link>
  );
}

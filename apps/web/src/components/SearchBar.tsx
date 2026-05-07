import { Search, X } from "lucide-react";
import { cn } from "@/lib/cn";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function SearchBar({
  value,
  onChange,
  placeholder = "Rechercher",
  className,
}: SearchBarProps) {
  return (
    <div className={cn("flex h-12 items-center rounded-xl bg-bg-elevated px-4", className)}>
      <Search size={18} className="text-text-muted" strokeWidth={2} />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") onChange("");
        }}
        placeholder={placeholder}
        // aria-label explicite : un placeholder seul n'est pas annoncé
        // par les screen readers comme un label de champ.
        aria-label={placeholder}
        className="ml-2 flex-1 bg-transparent text-base text-text outline-none placeholder:text-text-dim"
      />
      {value.length > 0 ? (
        <button
          type="button"
          onClick={() => onChange("")}
          className="ml-2 p-1 text-text-muted hover:text-text"
          aria-label="Effacer"
        >
          <X size={16} strokeWidth={2} />
        </button>
      ) : null}
    </div>
  );
}

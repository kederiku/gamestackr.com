import { Github, Heart } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-12 border-bg-divider border-t bg-bg/60 py-6">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-text-muted text-xs sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-1.5">
          <span>© {new Date().getFullYear()} Gamestackr</span>
          <span aria-hidden="true">·</span>
          <span className="flex items-center gap-1">
            Fait avec <Heart size={12} fill="#a855f7" strokeWidth={0} /> en France
          </span>
        </div>
        <a
          href="/admin/"
          className="flex items-center gap-1.5 transition-colors hover:text-text"
        >
          <Github size={12} strokeWidth={2} />
          Admin
        </a>
      </div>
    </footer>
  );
}

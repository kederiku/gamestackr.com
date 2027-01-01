import { ChevronLeft } from "lucide-react";
import { Link } from "react-router";

export function ProfileBackLink() {
  return (
    <Link
      to="/profile"
      className="mb-4 inline-flex min-h-11 items-center gap-1 font-medium text-sm text-text-muted transition-colors hover:text-text"
    >
      <ChevronLeft size={18} aria-hidden="true" />
      Retour au profil
    </Link>
  );
}

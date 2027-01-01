import { CircleAlert } from "lucide-react";
import { ICON_SIZE } from "@/lib/icons";

/** Message commun au formulaire, en complément des erreurs de champ. */
export function AuthAlert({ id, children }: { id?: string; children: string }) {
  return (
    <p
      role="alert"
      id={id}
      className="mt-3 flex items-start gap-2 rounded-button border border-danger/30 bg-danger/10 p-3 text-pretty text-sm text-status-error"
    >
      <CircleAlert aria-hidden="true" size={ICON_SIZE.sm} className="mt-0.5 shrink-0" />
      {children}
    </p>
  );
}

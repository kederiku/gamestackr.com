import { cn } from "@/lib/cn";

interface AvatarProps {
  username: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZES: Record<
  NonNullable<AvatarProps["size"]>,
  { ring: string; inner: string; text: string }
> = {
  sm: { ring: "size-9", inner: "size-[34px]", text: "text-sm" },
  md: { ring: "size-12", inner: "size-[44px]", text: "text-lg" },
  lg: { ring: "size-24", inner: "size-[88px]", text: "text-4xl" },
};

/**
 * Avatar utilisateur — initiale majuscule sur fond gradient brand.
 *
 * WHY : utilisateurs Gamestackr n'ont pas de photo de profil pour l'instant
 *   (auth simple username/password, pas d'upload média). Initiale + gradient
 *   accent-from → accent-to crée une identité visuelle reconnaissable sans
 *   effort utilisateur, et reste cohérent avec le DS. Distinct de
 *   `CreatorAvatar` (composant frère) qui gère une vraie photo YouTube
 *   scrapée avec fallback gradient identique.
 * STRUCTURE :
 *   - Wrapper outer rond gradient (le "ring" externe coloré)
 *   - Inner rond `bg-bg-elevated` qui contient l'initiale
 *   - 3 tailles preset : `sm` (36px / Header dropdown), `md` (48px /
 *     contextes généraux), `lg` (96px / page Profil)
 *   - Initiale = `username.slice(0, 1).toUpperCase()`
 * USAGE : `<Avatar username="cedric" size="sm" />` (Header dropdown).
 * DEPS : `cn` (clsx + tailwind-merge) uniquement, pas de query/store.
 */
export function Avatar({ username, size = "md", className }: AvatarProps) {
  const sizes = SIZES[size];
  const initial = username.slice(0, 1).toUpperCase();

  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-full",
        "bg-gradient-to-br from-accent-from to-accent-to",
        sizes.ring,
        className,
      )}
    >
      <div
        className={cn("flex items-center justify-center rounded-full bg-bg-elevated", sizes.inner)}
      >
        <span className={cn("font-bold text-text", sizes.text)}>{initial}</span>
      </div>
    </div>
  );
}

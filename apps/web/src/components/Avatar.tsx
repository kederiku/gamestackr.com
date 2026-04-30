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

export function Avatar({ username, size = "md", className }: AvatarProps) {
  const sizes = SIZES[size];
  const initial = username.slice(0, 1).toUpperCase();

  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-full",
        "bg-gradient-to-br from-[#3b82f6] to-[#a855f7]",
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

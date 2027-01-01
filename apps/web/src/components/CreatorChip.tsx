import { CreatorAvatar } from "@/components/CreatorAvatar";

interface CreatorChipProps {
  name: string;
  avatarUrl?: string | null;
}

export function CreatorChip({ name, avatarUrl }: CreatorChipProps) {
  return (
    <>
      <span aria-hidden="true" className="inline-flex shrink-0">
        <CreatorAvatar name={name} avatarUrl={avatarUrl} size={16} />
      </span>
      <span>{name}</span>
    </>
  );
}

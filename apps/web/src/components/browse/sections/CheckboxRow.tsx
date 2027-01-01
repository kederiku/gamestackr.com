interface CheckboxRowProps {
  name: string;
  checked: boolean;
  onToggle: () => void;
}

export function CheckboxRow({ name, checked, onToggle }: CheckboxRowProps) {
  return (
    <label className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-button px-2 py-1 text-sm hover:bg-bg-chip">
      <input
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        className="size-4 shrink-0 accent-accent"
      />
      <span className="wrap-anywhere">{name}</span>
    </label>
  );
}

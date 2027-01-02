import { Gamepad, Gamepad2, Monitor, Smartphone } from "lucide-react";

// L’API ne distingue pas les types de matériel. Les slugs connus servent
// uniquement à choisir un pictogramme décoratif.
export function platformIcon(slug: string) {
  if (["pc", "mac", "linux"].includes(slug)) return Monitor;
  if (["ios", "android"].includes(slug)) return Smartphone;
  if (["psp", "ps-vita", "switch", "3ds", "ds", "gba", "gbc", "gameboy"].includes(slug))
    return Gamepad;
  return Gamepad2;
}

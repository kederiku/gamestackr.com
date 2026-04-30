import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge des class Tailwind en gérant les conflits (clsx + tailwind-merge). */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

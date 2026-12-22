import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Joins conditional class names and resolves Tailwind conflicts so
 * component className overrides work predictably.
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

import { site } from "./site";

const MAX = 60;
const SUFFIX = ` | ${site.name}`;

export function fitTitle(core: string): string | { absolute: string } {
  const clean = core.replace(/\s+/g, " ").trim();
  if ((clean + SUFFIX).length <= MAX) return clean;
  return {
    absolute:
      clean.length <= MAX
        ? clean
        : clean.slice(0, MAX - 1).replace(/\s+\S*$/, "") + "…",
  };
}

export function shortName(full: string, max = 18): string {
  if (full.length <= max) return full;
  const parts = full.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0][0]}. ${parts.slice(1).join(" ")}` : full;
}

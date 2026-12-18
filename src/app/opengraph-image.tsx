import { ogCard, ogContentType, ogSize } from "@/lib/og";
import { site } from "@/lib/site";

export const alt = `${site.name} — ${site.tagline}`;
export const size = ogSize;
export const contentType = ogContentType;

export default function OpenGraphImage() {
  return ogCard({
    kicker: "Cricket Analytics Almanac",
    title: "IPL & PSL Matchup Stats",
    stats: [
      { label: "matches", value: site.matchCount.toLocaleString() },
      { label: "deliveries", value: site.deliveryCount.toLocaleString() },
      { label: "leagues", value: "IPL & PSL" },
    ],
    footer: `Ball-by-ball data from Cricsheet · Data up to ${site.dataThrough}`,
  });
}

import { ImageResponse } from "next/og";
import { getPublicMatchup } from "@/lib/public-stats";
import { site } from "@/lib/site";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function MatchupOgImage({
  params,
}: {
  params: Promise<{ league: string; pair: string }>;
}) {
  const { league, pair } = await params;
  const d = await getPublicMatchup(league, pair);
  const s = d?.stats.summary;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: "#0b1f17",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 28, color: "#6ee7b7", fontWeight: 700 }}>
          {d ? `${d.league.comp} HEAD-TO-HEAD` : site.name.toUpperCase()}
        </div>
        <div style={{ fontSize: 54, fontWeight: 800, lineHeight: 1.15 }}>
          {d ? `${d.batterName} vs ${d.bowlerName}` : site.name}
        </div>
        {s && (
          <div style={{ display: "flex", gap: 48, fontSize: 36, color: "#e2e8f0" }}>
            <span>{s.runs} runs</span>
            <span>{s.ballsFaced} balls</span>
            <span>{s.dismissals} outs</span>
            <span>SR {s.battingStrikeRate}</span>
          </div>
        )}
        <div style={{ fontSize: 24, color: "#94a3b8" }}>
          {site.name} · Cricsheet data through {site.dataThrough}
        </div>
      </div>
    ),
    size
  );
}

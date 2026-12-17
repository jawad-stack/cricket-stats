import { ImageResponse } from "next/og";
import { site } from "@/lib/site";

export const alt = `${site.name} — ${site.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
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
          background: "linear-gradient(135deg, #04130f 0%, #0b2920 55%, #0f172a 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontSize: 24,
            color: "#6ee7b7",
            fontWeight: 700,
            letterSpacing: "0.04em",
          }}
        >
          <span>CRICKET INSIGHTS STUDIO</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 62, fontWeight: 800, lineHeight: 1.1 }}>
            IPL &amp; PSL Matchup Analytics
          </div>
          <div style={{ fontSize: 30, color: "#cbd5e1", lineHeight: 1.3 }}>
            Batter vs bowler head-to-heads, phase splits &amp; qualified leaderboards
          </div>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 26,
            color: "#94a3b8",
            borderTop: "1px solid rgba(148, 163, 184, 0.25)",
            paddingTop: 24,
          }}
        >
          <span>
            {site.matchCount.toLocaleString()} matches •{" "}
            {site.deliveryCount.toLocaleString()} balls
          </span>
          <span>Data: Cricsheet (through {site.dataThrough})</span>
        </div>
      </div>
    ),
    size
  );
}

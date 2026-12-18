import { ImageResponse } from "next/og";

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";

export function ogCard({
  kicker,
  title,
  stats = [],
  footer,
}: {
  kicker: string;
  title: string;
  stats?: { label: string; value: string }[];
  footer: string;
}) {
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
          background: "#0F2A20",
          color: "#FAF8F4",
          fontFamily: "sans-serif",
          borderTop: "10px solid #C89B3C",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 24,
            color: "#D9C39A",
            textTransform: "uppercase",
            letterSpacing: 3,
            fontWeight: 700,
          }}
        >
          <span>{kicker}</span>
          <span>CRICKET INSIGHTS STUDIO</span>
        </div>

        <div
          style={{
            fontSize: title.length > 42 ? 52 : 64,
            fontWeight: 800,
            lineHeight: 1.12,
            color: "#FFFFFF",
          }}
        >
          {title}
        </div>

        {stats.length > 0 ? (
          <div style={{ display: "flex", gap: 48 }}>
            {stats.slice(0, 4).map((s) => (
              <div
                key={s.label}
                style={{ display: "flex", flexDirection: "column", gap: 4 }}
              >
                <div style={{ fontSize: 44, fontWeight: 800, color: "#FAF8F4" }}>
                  {s.value}
                </div>
                <div
                  style={{
                    fontSize: 20,
                    color: "#B8C7BF",
                    textTransform: "uppercase",
                    letterSpacing: 1,
                  }}
                >
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 28, color: "#D4DFDA" }}>
            Ball-by-ball IPL &amp; PSL analytics calculated under T20 rules
          </div>
        )}

        <div
          style={{
            fontSize: 22,
            color: "#B8C7BF",
            borderTop: "1px solid rgba(250, 248, 244, 0.2)",
            paddingTop: 20,
          }}
        >
          {footer}
        </div>
      </div>
    ),
    ogSize
  );
}

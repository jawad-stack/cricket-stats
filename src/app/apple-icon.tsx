import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 36,
          background: "#0F3D2E",
          border: "6px solid #C89B3C",
        }}
      >
        <svg
          width="116"
          height="116"
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="9" y="8" width="2.8" height="21" rx="1.2" fill="#FAF8F4" />
          <rect x="16.6" y="8" width="2.8" height="21" rx="1.2" fill="#FAF8F4" />
          <rect x="24.2" y="8" width="2.8" height="21" rx="1.2" fill="#FAF8F4" />
          <rect x="8.2" y="5.4" width="8.6" height="2.3" rx="1.1" fill="#C89B3C" />
          <rect x="19.2" y="5.4" width="8.6" height="2.3" rx="1.1" fill="#C89B3C" />
          <circle cx="26.5" cy="24.5" r="6" fill="#9E2A2B" stroke="#FAF8F4" strokeWidth="1.2" />
        </svg>
      </div>
    ),
    size
  );
}

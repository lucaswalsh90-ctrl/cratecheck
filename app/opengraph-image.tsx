import { ImageResponse } from "next/og";

export const alt = "CrateCheck — Know what that record is worth";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#0c0a09",
          color: "#f5f5f4",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: 180,
            height: 180,
            borderRadius: 999,
            background: "#060606",
            border: "10px solid #292524",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 40,
          }}
        >
          <div style={{ width: 54, height: 54, borderRadius: 999, background: "#f59e0b" }} />
        </div>
        <div style={{ fontSize: 84, fontWeight: 800, letterSpacing: -2 }}>CrateCheck</div>
        <div style={{ fontSize: 36, color: "#a8a29e", marginTop: 16, textAlign: "center" }}>
          Know what that record is worth — instantly
        </div>
      </div>
    ),
    { ...size }
  );
}

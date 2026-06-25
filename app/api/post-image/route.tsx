import { ImageResponse } from "next/og";

export const runtime = "nodejs";

// Renders a 1080x1920 vertical post image (TikTok Photo Mode / IG carousel).
// kind=title | record | cta
const BG = "#0a0b10";
const VIOLET = "#8b7cf6";
const GOLD = "#f5c451";
const TEXT = "#f3f4f7";
const MUTED = "#969db0";
const SIZE = { width: 1080, height: 1920 };

export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const kind = p.get("kind") ?? "record";

  const Footer = (
    <div style={{ display: "flex", alignItems: "center", gap: 16, position: "absolute", bottom: 64, left: 72 }}>
      <div style={{ display: "flex", width: 52, height: 52, borderRadius: 26, background: "#050608", border: `3px solid ${VIOLET}`, alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: 16, height: 16, borderRadius: 8, background: VIOLET }} />
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <span style={{ fontSize: 34, fontWeight: 700, color: TEXT }}>CrateCheck</span>
        <span style={{ fontSize: 24, color: MUTED }}>free · link in bio</span>
      </div>
    </div>
  );

  let inner;
  if (kind === "title") {
    inner = (
      <div style={{ display: "flex", flexDirection: "column", padding: 90, height: "100%", justifyContent: "center" }}>
        <span style={{ fontSize: 44, color: VIOLET, fontWeight: 700, marginBottom: 24 }}>CRATE DIGGERS 👀</span>
        <span style={{ fontSize: 96, fontWeight: 800, color: TEXT, lineHeight: 1.05 }}>
          {p.get("title") ?? "Records people leave in the dollar bin that are secretly worth $$$"}
        </span>
        <span style={{ fontSize: 44, color: MUTED, marginTop: 40 }}>swipe →</span>
      </div>
    );
  } else if (kind === "cta") {
    inner = (
      <div style={{ display: "flex", flexDirection: "column", padding: 90, height: "100%", justifyContent: "center", alignItems: "center", textAlign: "center" }}>
        <div style={{ display: "flex", width: 180, height: 180, borderRadius: 90, background: "#050608", border: `6px solid ${VIOLET}`, alignItems: "center", justifyContent: "center", marginBottom: 56 }}>
          <div style={{ width: 54, height: 54, borderRadius: 27, background: VIOLET }} />
        </div>
        <span style={{ fontSize: 84, fontWeight: 800, color: TEXT, lineHeight: 1.1 }}>What&apos;s YOUR record worth?</span>
        <span style={{ fontSize: 46, color: MUTED, marginTop: 36 }}>Snap any record. Free. No signup.</span>
        <span style={{ fontSize: 50, color: GOLD, marginTop: 48, fontWeight: 700 }}>cratecheck-one.vercel.app</span>
      </div>
    );
  } else {
    const cover = p.get("cover");
    const rank = p.get("rank");
    const total = p.get("total");
    const value = p.get("value");
    inner = (
      <div style={{ display: "flex", flexDirection: "column", padding: 80, height: "100%", justifyContent: "center", alignItems: "center" }}>
        {rank && (
          <span style={{ fontSize: 40, color: VIOLET, fontWeight: 700, marginBottom: 28 }}>
            {rank}{total ? ` / ${total}` : ""}
          </span>
        )}
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} width={620} height={620} style={{ borderRadius: 24, objectFit: "cover", boxShadow: "0 30px 80px rgba(0,0,0,0.6)" }} alt="" />
        ) : null}
        <span style={{ fontSize: 60, fontWeight: 800, color: TEXT, marginTop: 56, textAlign: "center" }}>{p.get("artist")}</span>
        <span style={{ fontSize: 44, color: MUTED, marginTop: 8, textAlign: "center" }}>{p.get("title")}</span>
        {p.get("sub") && <span style={{ fontSize: 32, color: MUTED, marginTop: 16 }}>{p.get("sub")}</span>}
        {value && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 48 }}>
            <span style={{ fontSize: 36, color: MUTED }}>worth from</span>
            <span style={{ fontSize: 130, fontWeight: 800, color: GOLD, lineHeight: 1 }}>${value}</span>
          </div>
        )}
      </div>
    );
  }

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: BG, position: "relative" }}>
        {inner}
        {Footer}
      </div>
    ),
    { ...SIZE }
  );
}

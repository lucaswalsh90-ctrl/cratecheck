// Generates CrateCheck app icons (a vinyl record) as PNGs, no dependencies.
// Pure-JS rasterizer + Node zlib PNG encoder. Run: node scripts/gen-icons.mjs
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";

// Brand: deep ink background + violet label/ring (matches the app's violet+gold theme).
const BG = [10, 11, 16];
const DISC = [6, 6, 8];
const GROOVE = [25, 28, 37];
const AMBER = [139, 124, 246]; // violet accent

function colorAt(x, y, n) {
  const cx = n / 2,
    cy = n / 2;
  const d = Math.hypot(x - cx, y - cy);
  const discR = n * 0.43;
  const ringW = n * 0.014;
  const labelR = n * 0.14;
  const holeR = n * 0.026;
  if (d <= holeR) return BG;
  if (d <= labelR) return AMBER;
  if (d <= discR) {
    // subtle concentric grooves
    const groove = Math.sin((d / n) * 140) > 0.6;
    return groove ? GROOVE : DISC;
  }
  if (d <= discR + ringW) return AMBER;
  return BG;
}

function render(n) {
  // 3x3 supersample for anti-aliasing
  const raw = Buffer.alloc(n * (n * 4 + 1));
  for (let y = 0; y < n; y++) {
    raw[y * (n * 4 + 1)] = 0; // filter byte
    for (let x = 0; x < n; x++) {
      let r = 0,
        g = 0,
        b = 0;
      for (let sy = 0; sy < 3; sy++)
        for (let sx = 0; sx < 3; sx++) {
          const c = colorAt(x + (sx + 0.5) / 3, y + (sy + 0.5) / 3, n);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      const o = y * (n * 4 + 1) + 1 + x * 4;
      raw[o] = Math.round(r / 9);
      raw[o + 1] = Math.round(g / 9);
      raw[o + 2] = Math.round(b / 9);
      raw[o + 3] = 255;
    }
  }
  return pngEncode(raw, n, n);
}

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function chunk(type, data) {
  const t = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}
function pngEncode(raw, w, h) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync("public", { recursive: true });
const targets = [
  ["app/icon.png", 512],
  ["app/apple-icon.png", 180],
  ["public/icon-192.png", 192],
  ["public/icon-512.png", 512],
  ["public/profile.png", 1024], // TikTok / Instagram profile picture
];
for (const [path, size] of targets) {
  writeFileSync(path, render(size));
  console.log("wrote", path, size + "px");
}

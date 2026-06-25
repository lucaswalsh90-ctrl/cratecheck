import type { MetadataRoute } from "next";

const BASE = process.env.APP_BASE_URL ?? "https://cratecheck-one.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: BASE, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${BASE}/scan`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${BASE}/crate`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
  ];
}

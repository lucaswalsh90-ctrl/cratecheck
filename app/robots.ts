import type { MetadataRoute } from "next";

const BASE = process.env.APP_BASE_URL ?? "https://cratecheck-one.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/account"],
    },
    sitemap: `${BASE}/sitemap.xml`,
  };
}

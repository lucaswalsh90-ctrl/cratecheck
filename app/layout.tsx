import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Space_Grotesk } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const spaceGrotesk = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_BASE_URL ?? "https://cratecheck.app"),
  title: "CrateCheck — Know what that record is worth",
  description:
    "Snap a photo of any vinyl record and instantly see what it's worth — the exact pressing, priced by condition. Built for crate diggers, thrifters, and collectors.",
  applicationName: "CrateCheck",
  appleWebApp: {
    capable: true,
    title: "CrateCheck",
    statusBarStyle: "black-translucent",
  },
  openGraph: {
    title: "CrateCheck — Know what that record is worth",
    description:
      "Snap any vinyl record and instantly see what it's worth — the exact pressing, priced by condition.",
    type: "website",
    siteName: "CrateCheck",
  },
  twitter: {
    card: "summary_large_image",
    title: "CrateCheck — Know what that record is worth",
    description: "Snap any vinyl record and instantly see what it's worth.",
  },
};

export const viewport: Viewport = {
  themeColor: "#0c0a09",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${spaceGrotesk.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {children}
        <Analytics />
      </body>
    </html>
  );
}

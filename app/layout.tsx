import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/bodoni-moda/standard.css";
import "@fontsource/barlow-condensed/latin-300.css";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fcfbf9",
};

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

function parseSiteUrl(raw: string): URL {
  try {
    return new URL(raw);
  } catch {
    return new URL("http://localhost:3000");
  }
}

export const metadata: Metadata = {
  metadataBase: parseSiteUrl(siteUrl),
  title: "Vélorne: Collection N° 01",
  description:
    "Explore five looks from the Vélorne collection in an interactive 3D runway with close-up fabric inspection.",
  openGraph: {
    title: "Vélorne: Collection N° 01",
    description:
      "Interactive 3D editorial runway showcasing five couture looks.",
    type: "website",
    images: [{ url: "/stills/roselle.webp", width: 690, height: 1293 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Vélorne: Collection N° 01",
    description:
      "Interactive 3D editorial runway showcasing five couture looks.",
    images: ["/stills/roselle.webp"],
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/bodoni-moda/standard.css";
import "@fontsource/barlow-condensed/latin-300.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vélorne — Collection N° 01",
  description:
    "Explore five looks from the Vélorne collection in an interactive 3D runway.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

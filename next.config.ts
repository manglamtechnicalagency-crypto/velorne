import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  reactStrictMode: true,
  output: "export",
  images: { unoptimized: true },
};
export default config;

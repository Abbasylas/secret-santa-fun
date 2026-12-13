import type { NextConfig } from "next";

/** Versioned pictures never change under the same name: cache them for a year. */
const forever = [
  { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      { source: "/scare-v:version.webp", headers: forever },
      { source: "/greed-v:version.webp", headers: forever },
    ];
  },
};

export default nextConfig;

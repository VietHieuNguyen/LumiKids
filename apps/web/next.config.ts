import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.NEXT_STANDALONE === "1" ? "standalone" : undefined,
  async headers() {
    // Only public, non-fingerprinted files. Private MinIO URLs retain their own policy.
    return ["/models/:path*", "/brand/:path*", "/game-scenes/:path*", "/game-demo/:path*", "/child-clay/:path*", "/og/:path*"].map(source => ({
      source, headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" }],
    }));
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

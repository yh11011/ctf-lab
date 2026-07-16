import type { NextConfig } from "next";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  turbopack: {
    root
  },
  async rewrites() {
    return [
      {
        source: "/lab/:path*",
        destination: `${process.env.RUNNER_URL ?? "http://localhost:4100"}/lab/:path*`
      }
    ];
  }
};

export default nextConfig;

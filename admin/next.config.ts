import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  devIndicators: false,
  turbopack: { root: path.resolve(__dirname) },
  async rewrites() {
    const backend = (process.env.BACKEND_URL || "http://127.0.0.1:5000").replace(/\/$/, "");
    return [{ source: "/event-media/:key", destination: `${backend}/event-media/:key` }];
  },
};
export default nextConfig;

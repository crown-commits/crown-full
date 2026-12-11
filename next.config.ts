import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  devIndicators: false,
  turbopack: { root: path.resolve(__dirname) },
  images: { formats: ["image/avif", "image/webp"] },
  async rewrites() {
    const backend = (process.env.BACKEND_URL || "http://127.0.0.1:5000").replace(/\/$/, "");
    return ["/api/orders/:path*", "/api/razorpay/webhook", "/event-media/:key"]
      .map((source) => ({ source, destination: `${backend}${source}` }));
  },
};

export default nextConfig;

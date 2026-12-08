import type { NextConfig } from "next";
import path from "node:path";

const config: NextConfig = {
  output: process.env.TERUS_STANDALONE === "1" ? "standalone" : undefined,
  outputFileTracingRoot: path.resolve(__dirname),
  poweredByHeader: false,
  devIndicators: false,
  async rewrites() {
    return [{ source: "/favicon.ico", destination: "/assets/terus-icon.svg" }];
  },
};

export default config;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // @atlas/types is shipped as raw TypeScript; let Next transpile it.
  transpilePackages: ["@atlas/types"],
  async redirects() {
    // The World page grew into the Atlas (a map of a life, not just a tally).
    return [{ source: "/world", destination: "/atlas", permanent: true }];
  },
};

export default nextConfig;

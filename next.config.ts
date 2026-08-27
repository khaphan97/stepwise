import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  experimental: {
    // sims + viz renderers are imported through a registry; keep tree-shaking honest
    optimizePackageImports: ["motion"],
  },
};

export default withNextIntl(nextConfig);

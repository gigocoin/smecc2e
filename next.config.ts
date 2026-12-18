import type { NextConfig } from "next";
import path from "path";
import { fileURLToPath } from "url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  turbopack: {
    root: projectRoot,
  },
  experimental: {
    // Default is 10MB. Financial report uploads have no size cap.
    proxyClientMaxBodySize: "5gb",
  },
};

export default nextConfig;

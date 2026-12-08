import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  serverExternalPackages: ["postgres", "nodemailer", "@electric-sql/pglite"],
};

export default nextConfig;

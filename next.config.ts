import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native Module (Argon2) nicht bündeln
  serverExternalPackages: ["@node-rs/argon2"],
};

export default nextConfig;

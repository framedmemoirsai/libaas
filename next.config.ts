import { existsSync } from "node:fs";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  devIndicators: false, // the dev badge sits on top of the navbar's Home button
  env: {
    // On Vercel with no database the site runs on its own: the clothes come from public/demo and
    // changes stay in the visitor's browser.
    NEXT_PUBLIC_DEMO: process.env.NEXT_PUBLIC_DEMO ?? (process.env.VERCEL && !process.env.DATABASE_URL ? "1" : ""),
    // the stylists' photos aren't in the public repo
    NEXT_PUBLIC_NO_STYLIST_PHOTOS: existsSync("public/stylists/manish.jpg") ? "" : "1",
  },
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;

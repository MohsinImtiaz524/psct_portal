import type { MetadataRoute } from "next";

const ICON_VERSION = "2";

export default function manifest(): MetadataRoute.Manifest {
  return {
    // Keep `id` stable so installed PWAs update in place instead of requiring reinstall.
    id: "/dashboard",
    name: "NSCT Prep Portal",
    short_name: "NSCT Prep",
    description: "Your NSCT preparation and practice workspace.",
    start_url: "/login",
    scope: "/",
    display: "standalone",
    background_color: "#f7f7ee",
    theme_color: "#f7f7ee",
    icons: [
      { src: `/pwa-icon-192.png?v=${ICON_VERSION}`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `/pwa-icon-192.png?v=${ICON_VERSION}`, sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: `/pwa-icon-512.png?v=${ICON_VERSION}`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `/pwa-icon-512.png?v=${ICON_VERSION}`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

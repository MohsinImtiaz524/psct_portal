import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/dashboard",
    name: "NSCT Prep Portal",
    short_name: "NSCT Prep Portal",
    description: "Your NSCT preparation and practice workspace.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#e8e3d8",
    theme_color: "#e8e3d8",
    icons: [
      { src: "/pwa-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/pwa-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Taylor HQ",
    short_name: "Taylor HQ",
    description: "A calm shared home base for the family.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F4F0E8",
    theme_color: "#2E6A55",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NMT — NITT Fest Marketing Team",
    short_name: "NMT",
    description: "Every Connection. Every Conversation. Every Sponsorship.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#F7F9FD",
    theme_color: "#FFFFFF",
    icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" }],
  };
}

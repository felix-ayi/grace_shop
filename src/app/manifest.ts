import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SMART BOUTIQUE — LA GRÂCE SHOP",
    short_name: "SMART BOUTIQUE",
    description: "Gestion commerciale de LA GRÂCE SHOP.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: "#f5f7fb",
    theme_color: "#0b1f4b",
    lang: "fr",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}

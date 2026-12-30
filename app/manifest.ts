import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Weltmeister", short_name: "Weltmeister", start_url: "/", display: "standalone", orientation: "portrait", background_color: "#8ed3ee", theme_color: "#8ed3ee", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] };
}

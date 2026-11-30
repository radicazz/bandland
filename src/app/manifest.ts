import type { MetadataRoute } from "next";

import { site } from "@/config/site";
import { translations } from "@/i18n/translations";

// Mirrors --paper in globals.css; the manifest cannot read CSS variables.
const PAPER = "#f1e8d4";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name,
    short_name: site.name,
    description: translations.en.meta.description,
    start_url: "/",
    display: "browser",
    background_color: PAPER,
    theme_color: PAPER,
    icons: [
      { src: "/icon.png", sizes: "256x256", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}

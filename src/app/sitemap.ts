import type { MetadataRoute } from "next";

import { getSiteBaseUrl } from "@/config/embed";

// No lastModified: the build time says nothing about when shows or merch last changed.
export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getSiteBaseUrl();

  return [
    { url: baseUrl, changeFrequency: "weekly", priority: 1 },
    { url: `${baseUrl}/shows`, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/merch`, changeFrequency: "weekly", priority: 0.6 },
  ];
}

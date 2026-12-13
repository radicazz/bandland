export function getSiteBaseUrl(): string {
  // Callers append paths (`${base}/sitemap.xml`), so never end with a slash.
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (configuredUrl) {
    return configuredUrl;
  }

  const vercelUrl =
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    process.env.VERCEL_BRANCH_URL?.trim() ||
    process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return `https://${vercelUrl}`;
  }

  return "http://localhost:3000";
}

export function getMetadataBase(): URL {
  return new URL(getSiteBaseUrl());
}

/**
 * The share image (app/opengraph-image.jpg, served at /opengraph-image.jpg). The public pages
 * set it explicitly: their own `openGraph` replaces the one Next builds from the file at the
 * app root. The alt text must match app/opengraph-image.alt.txt (a test checks it).
 */
export const SHARE_IMAGE = {
  url: "/opengraph-image.jpg",
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: "schmät in blackletter on torn cream paper beside black-and-white live photos of the band on red. Loud guitars. Afrikaans lyrics. Skollie spirit.",
} as const;

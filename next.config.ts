import type { NextConfig } from "next";
import { localePath, PUBLIC_PATHS } from "./src/i18n/routing";
import { locales } from "./src/i18n/translations";
import { getMediaHost } from "./src/config/media";

const mediaHost = getMediaHost(process.env.MEDIA_BLOB_READ_WRITE_TOKEN);
const mediaOrigin = mediaHost ? ` https://${mediaHost}` : "";

const reportOnlyPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  // Next hydration currently uses inline scripts.
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${mediaOrigin}`,
  "font-src 'self'",
  "media-src 'self' blob:",
  `connect-src 'self' https://vercel.com${mediaOrigin}`,
  "frame-src https://open.spotify.com https://embed.music.apple.com",
  "worker-src 'self' blob:",
].join("; ");

const publicRoutes = locales.flatMap((locale) =>
  PUBLIC_PATHS.map((path) => ({
    url: localePath(locale, path),
    internal: `/public-pages/${locale}${path === "/" ? "" : path}`,
  })),
);

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_MEDIA_HOST: mediaHost ?? "" },
  images: {
    formats: ["image/avif", "image/webp"],
    maximumRedirects: 0,
    maximumResponseBody: 10 * 1024 * 1024,
    remotePatterns: mediaHost
      ? [{ protocol: "https", hostname: mediaHost, port: "", pathname: "/media/**", search: "" }]
      : [],
  },
  async redirects() {
    return [
      ...PUBLIC_PATHS.map((path) => ({
        source: path === "/" ? "/en" : `/en${path}`,
        destination: path,
        permanent: true,
      })),
      ...publicRoutes.map(({ url, internal }) => ({
        source: internal,
        destination: url,
        permanent: true,
      })),
    ];
  },
  async rewrites() {
    return publicRoutes.map(({ url, internal }) => ({
      source: url,
      destination: internal,
    }));
  },
  async headers() {
    if (process.env.NODE_ENV === "development") return [];
    return [
      {
        source: "/:path*",
        headers: [{ key: "Content-Security-Policy-Report-Only", value: reportOnlyPolicy }],
      },
    ];
  },
  experimental: {
    // Public and admin routes use separate root layouts.
    globalNotFound: true,
  },
  compress: true,
  poweredByHeader: false,
};

export default nextConfig;

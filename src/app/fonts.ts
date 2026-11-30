import { Geist, Geist_Mono, Grenze_Gotisch } from "next/font/google";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  preload: false,
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const bandlandGothic = Grenze_Gotisch({
  variable: "--font-bandland-gothic",
  subsets: ["latin"],
  weight: "700",
  display: "swap",
});

/**
 * Font variables for <html>. Every root layout (public, admin, global 404) sets them there,
 * because the Tailwind theme resolves --font-sans at :root.
 */
export const fontVariables = `${geistSans.variable} ${geistMono.variable} ${bandlandGothic.variable}`;

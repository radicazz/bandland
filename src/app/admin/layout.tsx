import type { Metadata } from "next";
import type { ReactNode } from "react";

import { site } from "@/config/site";

export const metadata: Metadata = {
  title: { default: "Admin", template: `%s · Admin · ${site.name}` },
  robots: { index: false, follow: false },
};

/** Admin copy is English only, whatever language the visitor cookie sets on <html>. */
export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return <div lang="en">{children}</div>;
}

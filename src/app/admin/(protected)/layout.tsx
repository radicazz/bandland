import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { Container } from "@/components/Container";
import { AdminNav } from "@/components/admin/AdminNav";
import { getReadOnlyReason } from "@/lib/runtime-environment";
import { isSampleContentMode } from "@/lib/sample-content";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await auth();
  if (!session?.user) {
    redirect("/admin");
  }

  return (
    <section className="min-h-[calc(100dvh-4rem)]">
      <Container className="py-6 sm:py-10">
        <AdminNav />
        {getReadOnlyReason() ? (
          <p
            className="mt-6 border-2 border-highlight px-4 py-3 text-sm font-semibold text-highlight"
            role="status"
          >
            {isSampleContentMode()
              ? "Sample content mode is read-only. This local server shows built-in sample content and cannot save changes."
              : "Preview mode is read-only. This deployment displays production content but cannot change it."}
          </p>
        ) : null}
        <div className="mt-5 sm:mt-8">{children}</div>
      </Container>
    </section>
  );
}

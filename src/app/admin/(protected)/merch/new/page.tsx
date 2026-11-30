import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { MerchForm } from "@/components/admin/MerchForm";
import { createMerchAction } from "@/lib/admin-actions";
import { getMediaUploadPrefix } from "@/lib/media-store";
import { isReadOnlyDeployment } from "@/lib/runtime-environment";

export const metadata: Metadata = { title: "New merch" };

export default async function AdminMerchNewPage() {
  if (!(await auth())?.user) redirect("/admin");
  if (isReadOnlyDeployment()) redirect("/admin/merch");
  return (
    <section className="panel p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="kicker">Merch</p>
          <h1 className="headline mt-3 text-3xl">Add new merch</h1>
        </div>
        <Link href="/admin/merch" className="btn-zine w-full sm:w-auto">
          Back to merch
        </Link>
      </div>
      <MerchForm
        action={createMerchAction}
        submitLabel="Create merch"
        uploadPrefix={getMediaUploadPrefix("merch")}
      />
    </section>
  );
}

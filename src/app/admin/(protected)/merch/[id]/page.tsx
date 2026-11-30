import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { auth } from "@/auth";
import { MerchForm } from "@/components/admin/MerchForm";
import { updateMerchAction } from "@/lib/admin-actions";
import { readMerch } from "@/lib/content-store";
import { getMediaUploadPrefix } from "@/lib/media-store";
import { isReadOnlyDeployment } from "@/lib/runtime-environment";

type AdminMerchEditPageProps = {
  params: Promise<{ id: string }>;
};

export const metadata: Metadata = { title: "Edit merch" };

export default async function AdminMerchEditPage({ params }: AdminMerchEditPageProps) {
  if (!(await auth())?.user) redirect("/admin");
  if (isReadOnlyDeployment()) redirect("/admin/merch");
  const { id } = await params;
  const items = await readMerch();
  const item = items.find((entry) => entry.id === id);

  if (!item) {
    notFound();
  }

  return (
    <section className="panel p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="kicker">Merch</p>
          <h1 className="headline mt-3 text-3xl">Edit merch</h1>
        </div>
        <Link href="/admin/merch" className="btn-zine w-full sm:w-auto">
          Back to merch
        </Link>
      </div>
      <MerchForm
        action={updateMerchAction}
        submitLabel="Save changes"
        initialValues={item}
        uploadPrefix={getMediaUploadPrefix("merch")}
      />
    </section>
  );
}

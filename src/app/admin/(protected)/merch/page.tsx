import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { ContentImage } from "@/components/ContentImage";
import { AdminNotice } from "@/components/admin/AdminNotice";
import { DeleteButton } from "@/components/admin/DeleteButton";
import { deleteMerchAction } from "@/lib/admin-actions";
import { readMerch } from "@/lib/content-store";
import { isReadOnlyDeployment } from "@/lib/runtime-environment";

export const metadata: Metadata = { title: "Merch" };

export default async function AdminMerchPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  if (!(await auth())?.user) redirect("/admin");
  const { saved, error } = await searchParams;
  const items = await readMerch();
  const readOnly = isReadOnlyDeployment();

  return (
    <section className="panel p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="headline text-3xl">Merch</h1>
          <p className="mt-2 text-sm text-text-muted">Manage merch items and store links.</p>
        </div>
        {!readOnly ? (
          <Link href="/admin/merch/new" className="btn-zine-red w-full sm:w-auto">
            New merch
          </Link>
        ) : null}
      </div>
      {/* New key per request: repeat results keep the same URL but must be announced again. */}
      <AdminNotice key={randomUUID()} value={saved} error={error} entity="Merch item" />

      {items.length === 0 ? (
        <div className="mt-6 border-2 border-dashed border-text p-6 text-sm text-text-muted">
          No merch items yet. Add the first one to get started.
        </div>
      ) : (
        <ul className="mt-6 grid gap-4">
          {items.map((item) => (
            <li key={item.id} className="border-2 border-text bg-bg p-4 sm:p-5">
              <div className="grid gap-4 sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:items-start">
                <div className="overflow-hidden border-2 border-border bg-surface">
                  <ContentImage
                    src={item.imageUrl}
                    alt=""
                    className="h-28 w-full object-cover sm:h-24"
                    fallbackClassName="flex h-28 w-full items-center justify-center bg-surface sm:h-24"
                    fallbackLabel="No photo"
                  />
                </div>
                <div className="min-w-0">
                  <p className="break-words text-base font-semibold text-text">{item.name}</p>
                  {item.description ? (
                    <p className="mt-2 break-words text-sm text-text-muted">{item.description}</p>
                  ) : null}
                  <p className="mt-2 break-words text-sm tabular-nums text-text">{item.price}</p>
                </div>
                {!readOnly ? (
                  <div className="grid w-full gap-2 sm:w-auto sm:items-center">
                    <Link
                      href={`/admin/merch/${item.id}`}
                      aria-label={`Edit ${item.name}`}
                      className="btn-zine-red w-full sm:w-auto"
                    >
                      Edit
                    </Link>
                    <form action={deleteMerchAction} className="w-full sm:w-auto">
                      <input type="hidden" name="id" value={item.id} />
                      <DeleteButton itemName={item.name} />
                    </form>
                  </div>
                ) : null}
              </div>
              <a
                className="mt-4 inline-flex min-h-11 items-center break-all text-xs font-bold text-highlight underline underline-offset-4"
                href={item.href}
                target="_blank"
                rel="noreferrer"
                aria-label={`Store link: ${item.name} (opens in a new tab)`}
              >
                Store link
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

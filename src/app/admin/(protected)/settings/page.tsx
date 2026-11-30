import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { AdminNotice } from "@/components/admin/AdminNotice";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { normalizeWidgets } from "@/content/settings-defaults";
import { updateSettingsAction } from "@/lib/admin-actions";
import { readSettings } from "@/lib/content-store";
import { isReadOnlyDeployment } from "@/lib/runtime-environment";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  if (!(await auth())?.user) redirect("/admin");
  const { saved } = await searchParams;
  const stored = await readSettings();
  const settings = { ...stored, widgets: normalizeWidgets(stored.widgets) };
  const readOnly = isReadOnlyDeployment();

  return (
    <section>
      <h1 className="headline text-3xl">Site settings</h1>
      <p className="mt-2 text-sm text-text-muted">
        Control the home page layout, the latest release, the footer and social links.
      </p>
      {/* Keyed by version so a repeat save is announced again. */}
      <AdminNotice key={`notice-${settings.updatedAt}`} value={saved} entity="Settings" />
      {readOnly ? (
        <p className="mt-4 text-sm text-text-muted">Settings cannot be changed in preview mode.</p>
      ) : null}
      {/* Remount after a save so the fields and their version always match. */}
      <SettingsForm
        key={`form-${settings.updatedAt}`}
        action={updateSettingsAction}
        settings={settings}
        readOnly={readOnly}
      />
    </section>
  );
}

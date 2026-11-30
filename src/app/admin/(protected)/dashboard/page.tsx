import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { auth } from "@/auth";

import { readAudit, readMerch, readShows } from "@/lib/content-store";
import { isReadOnlyDeployment } from "@/lib/runtime-environment";

function formatAuditDate(value: string) {
  return new Intl.DateTimeFormat("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Johannesburg",
  }).format(new Date(value));
}

const actions = [
  { href: "/admin/shows/new", label: "Add a show", hint: "Publish a new live date", writes: true },
  { href: "/admin/merch/new", label: "Add merch", hint: "Create a store listing", writes: true },
  { href: "/admin/shows", label: "Manage shows", hint: "Edit dates and tickets" },
  { href: "/admin/merch", label: "Manage merch", hint: "Edit products and links" },
  {
    href: "/admin/settings",
    label: "Site settings",
    hint: "Home widgets, latest release and footer",
  },
] as const;

export const metadata: Metadata = { title: "Dashboard" };

export default async function AdminDashboardPage() {
  if (!(await auth())?.user) redirect("/admin");

  const readOnly = isReadOnlyDeployment();
  const visibleActions = actions.filter((action) => !readOnly || !("writes" in action));
  const [shows, merch, audit] = await Promise.all([
    readShows(),
    readMerch(),
    // null means the log could not be read, which is not the same as having no changes.
    readAudit().catch((error: unknown) => {
      console.error("[Admin] Unable to read the activity log", error);
      return null;
    }),
  ]);

  return (
    <div className="grid gap-6 sm:gap-8">
      <h1 className="headline text-3xl">Dashboard</h1>
      <section>
        <p className="kicker">Quick actions</p>
        <h2 className="headline mt-4 text-4xl sm:text-5xl">What are we doing?</h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {visibleActions.map((action, index) => (
            <Link
              key={action.href}
              href={action.href}
              className="group border-2 border-text bg-bg p-4 transition-colors hover:border-highlight hover:bg-surface sm:p-5"
            >
              <span className="font-mono text-sm tabular-nums text-text-dim">0{index + 1}</span>
              <span className="mt-3 block text-base font-semibold text-text group-hover:text-highlight">
                {action.label}
              </span>
              <span className="mt-1 block text-sm text-text-muted">{action.hint}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        {[
          { label: "Shows", count: shows.length, href: "/admin/shows" },
          { label: "Merch", count: merch.length, href: "/admin/merch" },
        ].map((item) => (
          <Link key={item.label} href={item.href} className="panel p-5 sm:p-6">
            <p className="kicker">{item.label}</p>
            <p className="mt-3 font-mono text-4xl tabular-nums text-highlight">{item.count}</p>
          </Link>
        ))}
      </section>

      <section className="panel p-4 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="headline text-2xl">Recent changes</h2>
        </div>
        {audit === null ? (
          <p role="status" className="mt-4 text-sm font-semibold text-highlight">
            Activity log unavailable. Reload the page to try again.
          </p>
        ) : audit.length === 0 ? (
          <p className="mt-4 text-sm text-text-muted">No changes recorded yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border border-t-2 border-text">
            {audit.slice(0, 5).map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between"
              >
                <p className="text-sm text-text">
                  <span className="capitalize">{entry.action}</span> {entry.entity}
                </p>
                <p className="font-mono text-xs tabular-nums text-text-dim">
                  {formatAuditDate(entry.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

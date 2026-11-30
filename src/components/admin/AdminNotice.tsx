"use client";

import { useEffect, useState } from "react";

type AdminNoticeProps = {
  value?: string | undefined;
  error?: string | undefined;
  entity: string;
};

function getNotice({ value, error, entity }: AdminNoticeProps) {
  const name = entity.toLowerCase();
  if (error === "read-only") {
    return {
      role: "alert",
      text: `Preview deployments are read-only. The ${name} was not deleted.`,
    } as const;
  }
  if (error === "delete-failed") {
    return {
      role: "alert",
      text: `The ${name} could not be deleted. Reload the page to check it, then try again.`,
    } as const;
  }
  if (value === "created" || value === "updated" || value === "deleted") {
    return { role: "status", text: `${entity} ${value} successfully.` } as const;
  }
  return null;
}

export function AdminNotice(props: AdminNoticeProps) {
  const notice = getNotice(props);
  const text = notice?.text ?? "";
  const [announced, setAnnounced] = useState("");

  // Screen readers often skip a live region that appears already filled (as after a
  // redirect), so the region renders empty first and the text follows.
  useEffect(() => {
    const timer = setTimeout(() => setAnnounced(text), 100);
    return () => clearTimeout(timer);
  }, [text]);

  if (!notice) return null;
  return (
    <div role={notice.role}>
      {announced === text ? (
        <p className="mt-5 border-l-4 border-highlight bg-surface px-4 py-3 text-sm font-semibold text-text">
          {text}
        </p>
      ) : null}
    </div>
  );
}

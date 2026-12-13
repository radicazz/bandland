"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import {
  merchInputSchema,
  showInputSchema,
  siteSettingsSchema,
  SOCIAL_PLATFORMS,
  type MerchItem,
  type Show,
  type SiteSettings,
} from "@/content/schema";
import type { AdminFormState } from "@/lib/admin-form-state";
import {
  appendAuditEntry,
  ContentConflictError,
  mutateMerch,
  mutateSettings,
  mutateShows,
} from "@/lib/content-store";
import { MediaValidationError, validateManagedMedia } from "@/lib/media-store";
import { getReadOnlyReason, isReadOnlyDeployment } from "@/lib/runtime-environment";
import { getResolvedHasHappened } from "@/lib/shows";

type ContentEntity = "shows" | "merch" | "settings";

const STALE_VERSION_MESSAGE = "This changed since you opened it. Reload the page and try again.";

function normalizeInput(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

function optionalInput(value: FormDataEntryValue | null) {
  const normalized = normalizeInput(value);
  return normalized.length > 0 ? normalized : undefined;
}

function booleanInput(value: FormDataEntryValue | null) {
  return value !== null;
}

/**
 * The version the edit form was opened with: the record's `updatedAt`, or for settings
 * `settings.updatedAt ?? ""`. Null when the form did not send one.
 */
function versionInput(formData: FormData) {
  const value = formData.get("version");
  return typeof value === "string" ? value.trim() : null;
}

function staleVersionState(): AdminFormState {
  return { status: "error", message: STALE_VERSION_MESSAGE };
}

function getUploadedImageUrl(formData: FormData) {
  return optionalInput(formData.get("uploadedImageUrl"));
}

function formatZodErrors(error: z.ZodError) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && fieldErrors[key] === undefined) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

async function requireAdmin() {
  const session = await auth();
  if (!session?.user) redirect("/admin");
  return session;
}

function readOnlyState(): AdminFormState | null {
  const reason = getReadOnlyReason();
  return reason ? { status: "error", message: reason } : null;
}

async function logAudit({
  action,
  entity,
  entityId,
  details,
}: {
  action: "create" | "update" | "delete";
  entity: ContentEntity;
  entityId: string;
  details?: string;
}) {
  try {
    await appendAuditEntry({
      id: randomUUID(),
      actor: "admin",
      action,
      entity,
      entityId,
      createdAt: new Date().toISOString(),
      ...(details ? { details } : {}),
    });
  } catch (error) {
    console.error("[Admin] Content saved but audit logging failed", error);
  }
}

/**
 * Refreshes the cached content and the static public pages that show it, in every language.
 *
 * Invalidate the internal route pattern to cover both languages, including the unprefixed
 * English URLs that rewrite to /public-pages/en. updateTag expires the corresponding Blob read.
 */
function revalidateContent(entity: ContentEntity) {
  updateTag(entity);
  if (entity === "settings") {
    // Settings feed the public layout (header, footer, socials) and the home page, so
    // refresh every page under it.
    revalidatePath("/public-pages/[locale]", "layout");
    return;
  }
  revalidatePath("/public-pages/[locale]", "page");
  revalidatePath(
    entity === "shows" ? "/public-pages/[locale]/shows" : "/public-pages/[locale]/merch",
    "page",
  );
}

function storageErrorState(error: unknown): AdminFormState {
  if (error instanceof ContentConflictError) {
    console.error("[Admin] Gave up saving after repeated conflicts", error);
    return {
      status: "error",
      message: "Someone else was saving a change at the same moment. Try again.",
    };
  }
  if (error instanceof MediaValidationError) {
    return {
      status: "error",
      message: "Please choose a different image.",
      fieldErrors: { image: error.message },
    };
  }
  console.error("[Admin] Unable to save content", error);
  return {
    status: "error",
    message: "The change could not be saved. Check the Vercel storage connection or try again.",
  };
}

export async function createShowAction(
  _prevState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();
  const blocked = readOnlyState();
  if (blocked) return blocked;

  const uploadedImageUrl = getUploadedImageUrl(formData);
  const parsed = showInputSchema.safeParse({
    date: normalizeInput(formData.get("date")),
    hasHappened: booleanInput(formData.get("hasHappened")),
    timeFrame: optionalInput(formData.get("timeFrame")),
    venue: normalizeInput(formData.get("venue")),
    city: normalizeInput(formData.get("city")),
    price: optionalInput(formData.get("price")),
    priceOnline: optionalInput(formData.get("priceOnline")),
    priceDoor: optionalInput(formData.get("priceDoor")),
    ticketUrl: optionalInput(formData.get("ticketUrl")),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: formatZodErrors(parsed.error),
    };
  }

  let imageUrl: string | undefined;
  try {
    imageUrl = uploadedImageUrl ? await validateManagedMedia(uploadedImageUrl, "shows") : undefined;
  } catch (error) {
    return storageErrorState(error);
  }

  const now = new Date().toISOString();
  const nextShow: Show = {
    id: randomUUID(),
    ...parsed.data,
    createdAt: now,
    updatedAt: now,
    ...(imageUrl ? { imageUrl } : {}),
  };

  try {
    // Skips the append if a replayed write already stored this show.
    await mutateShows((shows) =>
      shows.some((show) => show.id === nextShow.id)
        ? { data: shows, result: undefined }
        : { data: [...shows, nextShow], result: undefined },
    );
  } catch (error) {
    return storageErrorState(error);
  }

  await logAudit({
    action: "create",
    entity: "shows",
    entityId: nextShow.id,
    details: JSON.stringify({ after: nextShow }),
  });
  revalidateContent("shows");
  redirect("/admin/shows?saved=created");
}

export async function updateShowAction(
  _prevState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();
  const blocked = readOnlyState();
  if (blocked) return blocked;

  const id = normalizeInput(formData.get("id"));
  const version = versionInput(formData);
  const uploadedImageUrl = getUploadedImageUrl(formData);
  if (!id) {
    return { status: "error", message: "Show ID is missing." };
  }
  if (version === null) return staleVersionState();

  const parsed = showInputSchema.safeParse({
    date: normalizeInput(formData.get("date")),
    hasHappened: booleanInput(formData.get("hasHappened")),
    timeFrame: optionalInput(formData.get("timeFrame")),
    venue: normalizeInput(formData.get("venue")),
    city: normalizeInput(formData.get("city")),
    price: optionalInput(formData.get("price")),
    priceOnline: optionalInput(formData.get("priceOnline")),
    priceDoor: optionalInput(formData.get("priceDoor")),
    ticketUrl: optionalInput(formData.get("ticketUrl")),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: formatZodErrors(parsed.error),
    };
  }

  let imageUrl: string | undefined;
  try {
    imageUrl = uploadedImageUrl ? await validateManagedMedia(uploadedImageUrl, "shows") : undefined;
  } catch (error) {
    return storageErrorState(error);
  }

  const shouldRemoveImage = booleanInput(formData.get("removeImage"));
  const updatedAt = new Date().toISOString();
  let change: { before: Show; after: Show } | undefined;
  try {
    const outcome = await mutateShows((shows) => {
      const index = shows.findIndex((show) => show.id === id);
      const current = shows[index];
      if (!current) return { data: shows, result: "not-found" as const };
      // A retried write that already landed: the stored copy is the one we stamped.
      if (change && current.updatedAt === updatedAt)
        return { data: shows, result: "saved" as const };
      if (current.updatedAt !== version) return { data: shows, result: "stale" as const };

      const after: Show = { ...current, ...parsed.data, updatedAt };
      // Older data stored a date-derived "happened" flag. Moving the show to a new,
      // upcoming date clears it, even though the edit form re-posts it ticked.
      const dateChanged = Date.parse(after.date) !== Date.parse(current.date);
      if (
        dateChanged &&
        current.hasHappened === true &&
        !getResolvedHasHappened({ date: after.date })
      ) {
        after.hasHappened = false;
      }
      if (imageUrl) after.imageUrl = imageUrl;
      else if (shouldRemoveImage) delete after.imageUrl;

      change = { before: current, after };
      const next = [...shows];
      next[index] = after;
      return { data: next, result: "saved" as const };
    });

    if (outcome === "not-found") {
      return { status: "error", message: "Show not found." };
    }
    if (outcome === "stale") return staleVersionState();
  } catch (error) {
    return storageErrorState(error);
  }

  await logAudit({
    action: "update",
    entity: "shows",
    entityId: id,
    details: JSON.stringify(change),
  });
  revalidateContent("shows");
  redirect("/admin/shows?saved=updated");
}

export async function deleteShowAction(formData: FormData): Promise<void> {
  await requireAdmin();
  if (isReadOnlyDeployment()) redirect("/admin/shows?error=read-only");
  const id = normalizeInput(formData.get("id"));
  if (!id) redirect("/admin/shows?error=delete-failed");

  let removed: Show | undefined;
  let failed = false;
  try {
    await mutateShows((shows) => {
      const item = shows.find((show) => show.id === id);
      if (!item) return { data: shows, result: undefined };
      removed = item;
      return { data: shows.filter((show) => show.id !== id), result: undefined };
    });
  } catch (error) {
    console.error("[Admin] Unable to delete show", error);
    failed = true;
  }
  // redirect() throws, so it stays outside the try block.
  if (failed) redirect("/admin/shows?error=delete-failed");

  if (removed) {
    await logAudit({
      action: "delete",
      entity: "shows",
      entityId: id,
      details: JSON.stringify({ before: removed }),
    });
  }
  revalidateContent("shows");
  redirect("/admin/shows?saved=deleted");
}

export async function createMerchAction(
  _prevState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();
  const blocked = readOnlyState();
  if (blocked) return blocked;

  const uploadedImageUrl = getUploadedImageUrl(formData);
  const parsed = merchInputSchema.safeParse({
    name: normalizeInput(formData.get("name")),
    description: optionalInput(formData.get("description")),
    price: normalizeInput(formData.get("price")),
    href: normalizeInput(formData.get("href")),
    badge: optionalInput(formData.get("badge")),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: formatZodErrors(parsed.error),
    };
  }

  let imageUrl: string | undefined;
  try {
    imageUrl = uploadedImageUrl ? await validateManagedMedia(uploadedImageUrl, "merch") : undefined;
  } catch (error) {
    return storageErrorState(error);
  }

  const now = new Date().toISOString();
  const nextItem: MerchItem = {
    id: randomUUID(),
    ...parsed.data,
    createdAt: now,
    updatedAt: now,
    ...(imageUrl ? { imageUrl } : {}),
  };

  try {
    // Skips the append if a replayed write already stored this item.
    await mutateMerch((items) =>
      items.some((item) => item.id === nextItem.id)
        ? { data: items, result: undefined }
        : { data: [...items, nextItem], result: undefined },
    );
  } catch (error) {
    return storageErrorState(error);
  }

  await logAudit({
    action: "create",
    entity: "merch",
    entityId: nextItem.id,
    details: JSON.stringify({ after: nextItem }),
  });
  revalidateContent("merch");
  redirect("/admin/merch?saved=created");
}

export async function updateMerchAction(
  _prevState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();
  const blocked = readOnlyState();
  if (blocked) return blocked;

  const id = normalizeInput(formData.get("id"));
  const version = versionInput(formData);
  const uploadedImageUrl = getUploadedImageUrl(formData);
  if (!id) {
    return { status: "error", message: "Merch ID is missing." };
  }
  if (version === null) return staleVersionState();

  const parsed = merchInputSchema.safeParse({
    name: normalizeInput(formData.get("name")),
    description: optionalInput(formData.get("description")),
    price: normalizeInput(formData.get("price")),
    href: normalizeInput(formData.get("href")),
    badge: optionalInput(formData.get("badge")),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: formatZodErrors(parsed.error),
    };
  }

  let imageUrl: string | undefined;
  try {
    imageUrl = uploadedImageUrl ? await validateManagedMedia(uploadedImageUrl, "merch") : undefined;
  } catch (error) {
    return storageErrorState(error);
  }

  const shouldRemoveImage = booleanInput(formData.get("removeImage"));
  const updatedAt = new Date().toISOString();
  let change: { before: MerchItem; after: MerchItem } | undefined;
  try {
    const outcome = await mutateMerch((items) => {
      const index = items.findIndex((item) => item.id === id);
      const current = items[index];
      if (!current) return { data: items, result: "not-found" as const };
      // A retried write that already landed: the stored copy is the one we stamped.
      if (change && current.updatedAt === updatedAt)
        return { data: items, result: "saved" as const };
      if (current.updatedAt !== version) return { data: items, result: "stale" as const };

      const after: MerchItem = { ...current, ...parsed.data, updatedAt };
      if (!parsed.data.badge) delete after.badge;
      if (!parsed.data.description) delete after.description;
      if (imageUrl) after.imageUrl = imageUrl;
      else if (shouldRemoveImage) delete after.imageUrl;

      change = { before: current, after };
      const next = [...items];
      next[index] = after;
      return { data: next, result: "saved" as const };
    });

    if (outcome === "not-found") {
      return { status: "error", message: "Merch item not found." };
    }
    if (outcome === "stale") return staleVersionState();
  } catch (error) {
    return storageErrorState(error);
  }

  await logAudit({
    action: "update",
    entity: "merch",
    entityId: id,
    details: JSON.stringify(change),
  });
  revalidateContent("merch");
  redirect("/admin/merch?saved=updated");
}

export async function deleteMerchAction(formData: FormData): Promise<void> {
  await requireAdmin();
  if (isReadOnlyDeployment()) redirect("/admin/merch?error=read-only");
  const id = normalizeInput(formData.get("id"));
  if (!id) redirect("/admin/merch?error=delete-failed");

  let removed: MerchItem | undefined;
  let failed = false;
  try {
    await mutateMerch((items) => {
      const item = items.find((entry) => entry.id === id);
      if (!item) return { data: items, result: undefined };
      removed = item;
      return { data: items.filter((entry) => entry.id !== id), result: undefined };
    });
  } catch (error) {
    console.error("[Admin] Unable to delete merch item", error);
    failed = true;
  }
  // redirect() throws, so it stays outside the try block.
  if (failed) redirect("/admin/merch?error=delete-failed");

  if (removed) {
    await logAudit({
      action: "delete",
      entity: "merch",
      entityId: id,
      details: JSON.stringify({ before: removed }),
    });
  }
  revalidateContent("merch");
  redirect("/admin/merch?saved=deleted");
}

const SETTINGS_ENTITY_ID = "00000000-0000-4000-8000-000000000001";

const WIDGETS_UNREADABLE = "The widget layout could not be read. Reload the page and try again.";

function parseWidgetsInput(
  value: FormDataEntryValue | null,
): { ok: true; value: unknown } | { ok: false } {
  if (typeof value !== "string") return { ok: false };
  try {
    return { ok: true, value: JSON.parse(value) };
  } catch {
    return { ok: false };
  }
}

export async function updateSettingsAction(
  _prevState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();
  const blocked = readOnlyState();
  if (blocked) return blocked;

  const version = versionInput(formData);
  if (version === null) return staleVersionState();

  const widgets = parseWidgetsInput(formData.get("widgets"));
  if (!widgets.ok) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: { widgets: WIDGETS_UNREADABLE },
    };
  }

  const socials = SOCIAL_PLATFORMS.flatMap((label) => {
    const href = optionalInput(formData.get(`social:${label}`));
    return href ? [{ label, href }] : [];
  });

  const parsed = siteSettingsSchema.safeParse({
    hero: { tagline: optionalInput(formData.get("heroTagline")) },
    widgets: widgets.value,
    release: {
      title: normalizeInput(formData.get("releaseTitle")),
      description: optionalInput(formData.get("releaseDescription")),
      href: normalizeInput(formData.get("releaseHref")),
      embedUrl: optionalInput(formData.get("releaseEmbedUrl")),
    },
    footer: {
      tagline: optionalInput(formData.get("footerTagline")),
      contactEmail: normalizeInput(formData.get("contactEmail")),
    },
    socials,
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const [first, second, third] = issue.path;
      const key =
        first === "socials" && typeof second === "number" && third === "href"
          ? `social:${socials[second]?.label ?? ""}`
          : issue.path.join(".");
      if (fieldErrors[key] === undefined) fieldErrors[key] = issue.message;
    }
    return { status: "error", message: "Please correct the highlighted fields.", fieldErrors };
  }

  const updatedAt = new Date().toISOString();
  let change: { before: SiteSettings; after: SiteSettings } | undefined;
  try {
    const outcome = await mutateSettings((current) => {
      // A retried write that already landed: the stored copy is the one we stamped.
      if (change && current.updatedAt === updatedAt) {
        return { data: current, result: "saved" as const };
      }
      if ((current.updatedAt ?? "") !== version) {
        return { data: current, result: "stale" as const };
      }
      const after: SiteSettings = { ...parsed.data, updatedAt };
      change = { before: current, after };
      return { data: after, result: "saved" as const };
    });
    if (outcome === "stale") return staleVersionState();
  } catch (error) {
    return storageErrorState(error);
  }

  await logAudit({
    action: "update",
    entity: "settings",
    entityId: SETTINGS_ENTITY_ID,
    details: JSON.stringify(change),
  });
  revalidateContent("settings");
  redirect("/admin/settings?saved=updated");
}

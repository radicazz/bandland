import "server-only";

import { BlobError, BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { z } from "zod";

import {
  adminAuditSchema,
  merchItemSchema,
  showSchema,
  siteSettingsSchema,
  type AdminAuditEntry,
  type MerchItem,
  type Show,
  type SiteSettings,
} from "@/content/schema";
import { getDefaultSettings } from "@/content/settings-defaults";
import { parseStoredMerch, parseStoredSettings, parseStoredShows } from "@/content/stored";
import { getDataNamespace, requireWritableDeployment } from "@/lib/runtime-environment";
import { getSampleDocument, isSampleContentMode } from "@/lib/sample-content";

const MAX_MUTATION_ATTEMPTS = 4;
/** The audit log is written right after every content save, so it sees more contention. */
const MAX_AUDIT_ATTEMPTS = 8;
const RETRY_BASE_DELAY_MS = 40;
const RETRY_MAX_DELAY_MS = 400;
const MAX_AUDIT_ENTRIES = 100;

const CONTENT_FILES = {
  shows: "shows.json",
  merch: "merch.json",
  audit: "admin-audit.json",
  settings: "settings.json",
} as const;

type ContentKey = keyof typeof CONTENT_FILES;

/**
 * What a mutation returns. Returning the same `data` array/object it was given (by
 * reference) means "nothing to change": no write is made and `result` is returned as is.
 */
export type MutationResult<T, R> = { data: T; result: R };

type Parsed<T> = { data: T; preserved: unknown[] };

type ContentDocument<T> = {
  key: ContentKey;
  /** Validates what is written. */
  schema: z.ZodType<T>;
  /** Reads what is stored; may set aside records it cannot read (kept on write). */
  parse: (raw: unknown) => Parsed<T>;
  fallback: () => T;
  maxAttempts?: number;
};

export class ContentConflictError extends Error {
  constructor() {
    super("Content changed while this update was being saved. Please try again.");
    this.name = "ContentConflictError";
  }
}

/** Whether the private content store is configured (it is not in CI builds). */
export function hasContentStore() {
  return Boolean(process.env.CONTENT_BLOB_READ_WRITE_TOKEN?.trim());
}

function getContentToken() {
  const token = process.env.CONTENT_BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) {
    throw new Error(
      "CONTENT_BLOB_READ_WRITE_TOKEN is not configured. Run `npx vercel env pull .env.local`, " +
        "or use `npm run dev:sample` for read-only sample content.",
    );
  }
  return token;
}

function getContentPath(key: ContentKey) {
  return `content/${getDataNamespace()}/${CONTENT_FILES[key]}`;
}

function fetchBlob(key: ContentKey) {
  return get(getContentPath(key), {
    access: "private",
    token: getContentToken(),
    useCache: false,
  });
}

async function readSnapshot<T>(document: ContentDocument<T>) {
  if (isSampleContentMode()) {
    return { ...document.parse(getSampleDocument(document.key)), etag: null };
  }

  const response = await fetchBlob(document.key);
  if (!response) {
    return { data: document.fallback(), preserved: [] as unknown[], etag: null };
  }

  const raw = await new Response(response.stream).text();
  return { ...document.parse(JSON.parse(raw)), etag: response.blob.etag || "" };
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Full-jitter exponential backoff, so racing writers do not retry in lockstep. */
function retryDelay(attempt: number) {
  const ceiling = Math.min(RETRY_MAX_DELAY_MS, RETRY_BASE_DELAY_MS * 2 ** attempt);
  return Math.random() * ceiling;
}

/**
 * A create (`allowOverwrite: false`) only conflicts if the document now exists, i.e.
 * someone else created it first or an earlier attempt of ours landed. Any other error,
 * including a create rejected for another reason, is a real failure.
 */
async function isCreateConflict(key: ContentKey, error: unknown) {
  if (!(error instanceof BlobError)) return false;
  try {
    return (await fetchBlob(key)) !== null;
  } catch {
    return false;
  }
}

async function mutateJson<T, R>(
  document: ContentDocument<T>,
  mutate: (current: T) => MutationResult<T, R> | Promise<MutationResult<T, R>>,
) {
  requireWritableDeployment();
  const maxAttempts = document.maxAttempts ?? MAX_MUTATION_ATTEMPTS;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (attempt > 0) await wait(retryDelay(attempt));

    const current = await readSnapshot(document);
    if (current.etag === "") {
      // Without an etag the write would be unconditional and could overwrite a newer copy.
      throw new Error(`Stored ${document.key} has no etag; refusing to overwrite it.`);
    }

    const mutation = await mutate(current.data);
    if (Object.is(mutation.data, current.data)) {
      return mutation.result;
    }

    const validated = document.schema.parse(mutation.data);
    const body =
      Array.isArray(validated) && current.preserved.length > 0
        ? [...validated, ...current.preserved]
        : validated;

    try {
      await put(getContentPath(document.key), `${JSON.stringify(body, null, 2)}\n`, {
        access: "private",
        token: getContentToken(),
        contentType: "application/json",
        cacheControlMaxAge: 60,
        ...(current.etag === null
          ? { allowOverwrite: false }
          : { allowOverwrite: true, ifMatch: current.etag }),
      });
      return mutation.result;
    } catch (error) {
      const isConflict =
        error instanceof BlobPreconditionFailedError ||
        (current.etag === null && (await isCreateConflict(document.key, error)));
      if (!isConflict) {
        throw error;
      }
    }
  }

  throw new ContentConflictError();
}

const showsDocument: ContentDocument<Show[]> = {
  key: "shows",
  schema: showSchema.array(),
  parse: (raw) => {
    const { valid, invalid } = parseStoredShows(raw);
    return { data: valid, preserved: invalid };
  },
  fallback: () => [],
};

const merchDocument: ContentDocument<MerchItem[]> = {
  key: "merch",
  schema: merchItemSchema.array(),
  parse: (raw) => {
    const { valid, invalid } = parseStoredMerch(raw);
    return { data: valid, preserved: invalid };
  },
  fallback: () => [],
};

const settingsDocument: ContentDocument<SiteSettings> = {
  key: "settings",
  schema: siteSettingsSchema,
  parse: (raw) => ({ data: parseStoredSettings(raw), preserved: [] }),
  fallback: getDefaultSettings,
};

const auditDocument: ContentDocument<AdminAuditEntry[]> = {
  key: "audit",
  schema: adminAuditSchema.array(),
  parse: (raw) => ({ data: adminAuditSchema.array().parse(raw), preserved: [] }),
  fallback: () => [],
  maxAttempts: MAX_AUDIT_ATTEMPTS,
};

export async function readShows() {
  return (await readSnapshot(showsDocument)).data;
}

export async function mutateShows<R>(
  mutate: (shows: Show[]) => MutationResult<Show[], R> | Promise<MutationResult<Show[], R>>,
) {
  return mutateJson(showsDocument, mutate);
}

export async function readMerch() {
  return (await readSnapshot(merchDocument)).data;
}

export async function mutateMerch<R>(
  mutate: (
    items: MerchItem[],
  ) => MutationResult<MerchItem[], R> | Promise<MutationResult<MerchItem[], R>>,
) {
  return mutateJson(merchDocument, mutate);
}

export async function readSettings() {
  return (await readSnapshot(settingsDocument)).data;
}

export async function mutateSettings<R>(
  mutate: (
    settings: SiteSettings,
  ) => MutationResult<SiteSettings, R> | Promise<MutationResult<SiteSettings, R>>,
) {
  return mutateJson(settingsDocument, mutate);
}

export async function readAudit() {
  return (await readSnapshot(auditDocument)).data;
}

/** Appends an entry once: a replayed append with the same id is a no-op. */
export async function appendAuditEntry(entry: AdminAuditEntry) {
  return mutateJson(auditDocument, (entries) =>
    entries.some((existing) => existing.id === entry.id)
      ? { data: entries, result: undefined }
      : { data: [entry, ...entries].slice(0, MAX_AUDIT_ENTRIES), result: undefined },
  );
}

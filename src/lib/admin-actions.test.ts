import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class BlobError extends Error {}
  class BlobPreconditionFailedError extends BlobError {}
  class RedirectError extends Error {
    constructor(readonly url: string) {
      super("NEXT_REDIRECT");
    }
  }
  return {
    auth: vi.fn(),
    BlobError,
    BlobPreconditionFailedError,
    RedirectError,
    get: vi.fn(),
    put: vi.fn(),
    head: vi.fn(),
    updateTag: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@vercel/blob", () => ({
  BlobError: mocks.BlobError,
  BlobPreconditionFailedError: mocks.BlobPreconditionFailedError,
  get: mocks.get,
  put: mocks.put,
  head: mocks.head,
}));
vi.mock("next/cache", () => ({
  unstable_cache: (fn: unknown) => fn,
  updateTag: mocks.updateTag,
  revalidatePath: mocks.revalidatePath,
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new mocks.RedirectError(url);
  },
}));

import {
  createShowAction,
  deleteMerchAction,
  deleteShowAction,
  updateMerchAction,
  updateSettingsAction,
  updateShowAction,
} from "@/lib/admin-actions";
import { initialAdminFormState } from "@/lib/admin-form-state";
import { getDefaultSettings } from "@/content/settings-defaults";

const SHOW_ID = "70164137-f515-40b9-be69-d059f433bf21";
const MERCH_ID = "2cc4b4ea-b69c-4ee7-a53c-8ad1c41f25dd";
const VERSION = "2026-01-01T00:00:00.000Z";
const STALE = "This changed since you opened it. Reload the page and try again.";

const storedShow = {
  id: SHOW_ID,
  date: "2026-01-10T20:00:00+02:00",
  hasHappened: true,
  venue: "Mercury Live",
  city: "Cape Town",
  createdAt: VERSION,
  updatedAt: VERSION,
};

const storedMerch = {
  id: MERCH_ID,
  name: "Shirt",
  price: "R200",
  href: "https://shop.example.com/shirt",
  createdAt: VERSION,
  updatedAt: VERSION,
};

/** In-memory Blob store keyed by path, with etags that change on every write. */
let store: Map<string, { body: string; etag: string }>;
let etagCounter = 0;

function seed(file: string, value: unknown) {
  etagCounter += 1;
  store.set(`content/development/${file}`, {
    body: JSON.stringify(value),
    etag: `etag-${etagCounter}`,
  });
}

function stored(file: string) {
  const entry = store.get(`content/development/${file}`);
  return entry ? (JSON.parse(entry.body) as unknown) : undefined;
}

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

function showFields(overrides: Record<string, string> = {}) {
  return {
    id: SHOW_ID,
    version: VERSION,
    date: "2027-06-01T20:00:00+02:00",
    hasHappened: "on",
    venue: "Mercury Live",
    city: "Cape Town",
    ...overrides,
  };
}

function settingsFields(overrides: Record<string, string> = {}) {
  const defaults = getDefaultSettings();
  return {
    version: "",
    widgets: JSON.stringify(defaults.widgets),
    releaseTitle: "New song",
    releaseHref: "https://example.com/listen",
    contactEmail: "band@example.com",
    ...overrides,
  };
}

async function expectRedirect(promise: Promise<unknown>, url: string) {
  await expect(promise).rejects.toMatchObject({ url });
}

describe("admin server actions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    delete process.env.VERCEL_ENV;
    process.env.CONTENT_BLOB_READ_WRITE_TOKEN = "content-token";
    store = new Map();
    mocks.auth.mockResolvedValue({ user: { name: "Admin" } });
    mocks.get.mockImplementation(async (path: string) => {
      const entry = store.get(path);
      return entry ? { stream: new Response(entry.body).body, blob: { etag: entry.etag } } : null;
    });
    mocks.put.mockImplementation(
      async (
        path: string,
        body: string,
        options: { ifMatch?: string; allowOverwrite?: boolean },
      ) => {
        const existing = store.get(path);
        if (existing && options.ifMatch && existing.etag !== options.ifMatch) {
          throw new mocks.BlobPreconditionFailedError();
        }
        if (existing && !options.allowOverwrite) throw new mocks.BlobError("already exists");
        etagCounter += 1;
        store.set(path, { body, etag: `etag-${etagCounter}` });
        return {};
      },
    );
    seed("shows.json", [storedShow]);
    seed("merch.json", [storedMerch]);
  });

  describe("without a session", () => {
    it("redirects to sign-in and writes nothing", async () => {
      mocks.auth.mockResolvedValue(null);
      await expectRedirect(updateShowAction(initialAdminFormState, form(showFields())), "/admin");
      await expectRedirect(deleteShowAction(form({ id: SHOW_ID })), "/admin");
      await expectRedirect(
        updateSettingsAction(initialAdminFormState, form(settingsFields())),
        "/admin",
      );
      expect(mocks.put).not.toHaveBeenCalled();
    });
  });

  describe("in a Preview deployment", () => {
    beforeEach(() => {
      process.env.VERCEL_ENV = "preview";
    });

    it("refuses form saves as read-only", async () => {
      await expect(
        createShowAction(initialAdminFormState, form(showFields())),
      ).resolves.toMatchObject({ status: "error", message: "Preview deployments are read-only." });
      expect(mocks.put).not.toHaveBeenCalled();
    });

    it("redirects deletes back to the list with a read-only error", async () => {
      await expectRedirect(deleteShowAction(form({ id: SHOW_ID })), "/admin/shows?error=read-only");
      await expectRedirect(
        deleteMerchAction(form({ id: MERCH_ID })),
        "/admin/merch?error=read-only",
      );
      expect(mocks.put).not.toHaveBeenCalled();
    });
  });

  describe("shows", () => {
    it("rejects invalid input with field errors", async () => {
      const state = await createShowAction(
        initialAdminFormState,
        form(showFields({ venue: "", ticketUrl: "http://tickets.example.com" })),
      );
      expect(state.status).toBe("error");
      expect(state.fieldErrors).toMatchObject({
        venue: expect.any(String),
        ticketUrl: expect.any(String),
      });
      expect(mocks.put).not.toHaveBeenCalled();
    });

    it("creates a show once and revalidates the public pages in both languages", async () => {
      await expectRedirect(
        createShowAction(initialAdminFormState, form(showFields({ hasHappened: "" }))),
        "/admin/shows?saved=created",
      );
      expect(stored("shows.json")).toHaveLength(2);
      expect(mocks.updateTag).toHaveBeenCalledWith("shows");
      // The pages live at /en/... and /af/...; route patterns cover both languages.
      expect(mocks.revalidatePath.mock.calls).toEqual([
        ["/public-pages/[locale]", "page"],
        ["/public-pages/[locale]/shows", "page"],
      ]);
    });

    it("does not duplicate a created show when a landed write is replayed", async () => {
      // The first put lands, but the client sees a precondition failure (a lost response).
      const realPut = mocks.put.getMockImplementation()!;
      mocks.put.mockImplementationOnce(async (...args: Parameters<typeof realPut>) => {
        await realPut(...args);
        throw new mocks.BlobPreconditionFailedError();
      });
      await expectRedirect(
        createShowAction(initialAdminFormState, form(showFields())),
        "/admin/shows?saved=created",
      );
      expect(stored("shows.json")).toHaveLength(2);
    });

    it("reports a missing show", async () => {
      await expect(
        updateShowAction(
          initialAdminFormState,
          form(showFields({ id: "9b952b5b-569b-4684-939f-37606bb5102c" })),
        ),
      ).resolves.toMatchObject({ status: "error", message: "Show not found." });
      expect(mocks.put).not.toHaveBeenCalled();
    });

    it("rejects a save from a form opened before someone else's change", async () => {
      await expect(
        updateShowAction(
          initialAdminFormState,
          form(showFields({ version: "2025-12-31T00:00:00.000Z" })),
        ),
      ).resolves.toEqual({ status: "error", message: STALE });
      const withoutVersion = form(showFields());
      withoutVersion.delete("version");
      await expect(updateShowAction(initialAdminFormState, withoutVersion)).resolves.toEqual({
        status: "error",
        message: STALE,
      });
      expect(mocks.put).not.toHaveBeenCalled();
    });

    it("detects a change that lands between reading and writing", async () => {
      const realPut = mocks.put.getMockImplementation()!;
      mocks.put.mockImplementationOnce(async (...args: Parameters<typeof realPut>) => {
        // Another tab saves first.
        seed("shows.json", [
          { ...storedShow, venue: "Other tab", updatedAt: "2026-02-02T00:00:00Z" },
        ]);
        return realPut(...args);
      });
      await expect(updateShowAction(initialAdminFormState, form(showFields()))).resolves.toEqual({
        status: "error",
        message: STALE,
      });
      expect(stored("shows.json")).toMatchObject([{ venue: "Other tab" }]);
    });

    it("does not report its own replayed write as a conflict", async () => {
      const realPut = mocks.put.getMockImplementation()!;
      mocks.put.mockImplementationOnce(async (...args: Parameters<typeof realPut>) => {
        await realPut(...args);
        throw new mocks.BlobPreconditionFailedError();
      });
      await expectRedirect(
        updateShowAction(initialAdminFormState, form(showFields({ venue: "The Armchair" }))),
        "/admin/shows?saved=updated",
      );
      expect(stored("shows.json")).toMatchObject([{ venue: "The Armchair" }]);
    });

    it("clears a stored happened flag when the show moves to an upcoming date", async () => {
      await expectRedirect(
        updateShowAction(initialAdminFormState, form(showFields())),
        "/admin/shows?saved=updated",
      );
      expect(stored("shows.json")).toMatchObject([
        { date: "2027-06-01T20:00:00+02:00", hasHappened: false },
      ]);
    });

    it("keeps a manual happened tick when the date does not change", async () => {
      await expectRedirect(
        updateShowAction(
          initialAdminFormState,
          form(showFields({ date: storedShow.date, venue: "Renamed" })),
        ),
        "/admin/shows?saved=updated",
      );
      expect(stored("shows.json")).toMatchObject([{ hasHappened: true, venue: "Renamed" }]);
    });

    it("returns a storage error instead of throwing", async () => {
      mocks.put.mockRejectedValueOnce(new mocks.BlobError("Store suspended"));
      await expect(
        updateShowAction(initialAdminFormState, form(showFields())),
      ).resolves.toMatchObject({
        status: "error",
        message: expect.stringContaining("could not be saved"),
      });
    });

    it("returns a specific message when conflicts never settle", async () => {
      mocks.put.mockRejectedValue(new mocks.BlobPreconditionFailedError());
      await expect(
        createShowAction(initialAdminFormState, form(showFields())),
      ).resolves.toMatchObject({
        status: "error",
        message: expect.stringContaining("at the same moment"),
      });
    });

    it("deletes, and treats an already deleted show as deleted", async () => {
      await expectRedirect(deleteShowAction(form({ id: SHOW_ID })), "/admin/shows?saved=deleted");
      expect(stored("shows.json")).toEqual([]);
      mocks.updateTag.mockClear();
      await expectRedirect(deleteShowAction(form({ id: SHOW_ID })), "/admin/shows?saved=deleted");
      expect(mocks.updateTag).toHaveBeenCalledWith("shows");
    });

    it("redirects with an error when a delete cannot be saved", async () => {
      mocks.put.mockRejectedValueOnce(new mocks.BlobError("Store suspended"));
      await expectRedirect(
        deleteShowAction(form({ id: SHOW_ID })),
        "/admin/shows?error=delete-failed",
      );
      expect(stored("shows.json")).toHaveLength(1);
    });
  });

  describe("merch", () => {
    it("updates with a matching version and rejects a stale one", async () => {
      const fields = {
        id: MERCH_ID,
        version: VERSION,
        name: "Hoodie",
        price: "R400",
        href: "https://shop.example.com/hoodie",
      };
      await expectRedirect(
        updateMerchAction(initialAdminFormState, form(fields)),
        "/admin/merch?saved=updated",
      );
      expect(stored("merch.json")).toMatchObject([{ name: "Hoodie" }]);
      expect(mocks.updateTag).toHaveBeenCalledWith("merch");
      expect(mocks.revalidatePath).toHaveBeenCalledWith("/public-pages/[locale]", "page");
      expect(mocks.revalidatePath).toHaveBeenCalledWith("/public-pages/[locale]/merch", "page");

      await expect(updateMerchAction(initialAdminFormState, form(fields))).resolves.toEqual({
        status: "error",
        message: STALE,
      });
    });

    it("redirects with an error when a delete cannot be saved", async () => {
      mocks.put.mockRejectedValueOnce(new mocks.BlobError("Store suspended"));
      await expectRedirect(
        deleteMerchAction(form({ id: MERCH_ID })),
        "/admin/merch?error=delete-failed",
      );
    });
  });

  describe("settings", () => {
    it("saves, stamps a version and audits before and after", async () => {
      await expectRedirect(
        updateSettingsAction(initialAdminFormState, form(settingsFields())),
        "/admin/settings?saved=updated",
      );
      const saved = stored("settings.json") as { updatedAt?: string; release: { title: string } };
      expect(saved.release.title).toBe("New song");
      expect(saved.updatedAt).toEqual(expect.any(String));
      expect(mocks.updateTag).toHaveBeenCalledWith("settings");
      expect(mocks.revalidatePath).toHaveBeenCalledWith("/public-pages/[locale]", "layout");

      const [audit] = stored("admin-audit.json") as { details: string }[];
      const details = JSON.parse(audit!.details) as {
        before: { release: { title: string } };
        after: { release: { title: string } };
      };
      expect(details.before.release.title).toBe(getDefaultSettings().release.title);
      expect(details.after.release.title).toBe("New song");

      // The form opened before this save still holds the old (empty) version.
      await expect(
        updateSettingsAction(initialAdminFormState, form(settingsFields())),
      ).resolves.toEqual({ status: "error", message: STALE });
      await expectRedirect(
        updateSettingsAction(
          initialAdminFormState,
          form(settingsFields({ version: saved.updatedAt! })),
        ),
        "/admin/settings?saved=updated",
      );
    });

    it("rejects a save without a version", async () => {
      const fields = form(settingsFields());
      fields.delete("version");
      await expect(updateSettingsAction(initialAdminFormState, fields)).resolves.toEqual({
        status: "error",
        message: STALE,
      });
    });

    it("returns a field error for an unreadable widget layout", async () => {
      await expect(
        updateSettingsAction(initialAdminFormState, form(settingsFields({ widgets: "{oops" }))),
      ).resolves.toMatchObject({ status: "error", fieldErrors: { widgets: expect.any(String) } });
      expect(mocks.put).not.toHaveBeenCalled();
    });

    it("rejects non-https release and social links", async () => {
      const state = await updateSettingsAction(
        initialAdminFormState,
        form(
          settingsFields({
            releaseHref: "http://example.com/listen",
            "social:Instagram": "http://instagram.com/band",
          }),
        ),
      );
      expect(state.fieldErrors).toMatchObject({
        "release.href": expect.any(String),
        "social:Instagram": expect.any(String),
      });
    });
  });
});

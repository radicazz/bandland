import { beforeEach, describe, expect, it, vi } from "vitest";

const blobMocks = vi.hoisted(() => {
  class BlobError extends Error {}
  class BlobPreconditionFailedError extends BlobError {}
  return {
    BlobError,
    BlobPreconditionFailedError,
    get: vi.fn(),
    put: vi.fn(),
  };
});

vi.mock("@vercel/blob", () => blobMocks);

import {
  appendAuditEntry,
  ContentConflictError,
  mutateMerch,
  mutateShows,
  readAudit,
  readMerch,
  readSettings,
  readShows,
} from "@/lib/content-store";

const SHOW = {
  id: "70164137-f515-40b9-be69-d059f433bf21",
  date: "2027-03-15T20:00:00+02:00",
  venue: "Mercury Live",
  city: "Cape Town",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

const MERCH = {
  id: "2cc4b4ea-b69c-4ee7-a53c-8ad1c41f25dd",
  name: "Shirt",
  price: "R200",
  href: "https://shop.example.com/shirt",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

function written(call = 0) {
  return JSON.parse(blobMocks.put.mock.calls[call]?.[1] as string) as Record<string, unknown>[];
}

function blobResponse(value: unknown, etag = "etag-1") {
  return {
    stream: new Response(JSON.stringify(value)).body,
    blob: { etag },
  };
}

describe("Vercel content store", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    process.env.CONTENT_BLOB_READ_WRITE_TOKEN = "content-token";
    delete process.env.VERCEL_ENV;
    blobMocks.get.mockResolvedValue(null);
    blobMocks.put.mockResolvedValue({});
  });

  it("falls back to default settings when none are saved", async () => {
    const settings = await readSettings();
    expect(settings.widgets.map((widget) => widget.id)).toEqual(["release", "nextShow", "merch"]);
    expect(settings.footer.contactEmail).toContain("@");
    expect(blobMocks.get).toHaveBeenCalledWith(
      "content/development/settings.json",
      expect.objectContaining({ access: "private" }),
    );
  });

  it("returns empty content when a namespace has not been initialized", async () => {
    await expect(readShows()).resolves.toEqual([]);
    expect(blobMocks.get).toHaveBeenCalledWith("content/development/shows.json", {
      access: "private",
      token: "content-token",
      useCache: false,
    });
  });

  it("blocks writes from Preview at the storage boundary", async () => {
    process.env.VERCEL_ENV = "preview";
    await expect(mutateShows((shows) => ({ data: shows, result: undefined }))).rejects.toThrow(
      "Preview deployments are read-only",
    );
    expect(blobMocks.put).not.toHaveBeenCalled();
  });

  it("retries a conditional-write conflict using the latest data", async () => {
    blobMocks.get
      .mockResolvedValueOnce(blobResponse([], "etag-1"))
      .mockResolvedValueOnce(blobResponse([], "etag-2"));
    blobMocks.put
      .mockRejectedValueOnce(new blobMocks.BlobPreconditionFailedError())
      .mockResolvedValueOnce({});

    await mutateShows((shows) => ({ data: [...shows], result: undefined }));
    expect(blobMocks.put).toHaveBeenCalledTimes(2);
    expect(blobMocks.put).toHaveBeenLastCalledWith(
      "content/development/shows.json",
      "[]\n",
      expect.objectContaining({ ifMatch: "etag-2", allowOverwrite: true }),
    );
  });

  it("caps the audit log at 100 records", async () => {
    const entries = Array.from({ length: 100 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      actor: "admin",
      action: "create" as const,
      entity: "shows" as const,
      entityId: "70164137-f515-40b9-be69-d059f433bf21",
      createdAt: "2026-01-01T00:00:00Z",
    }));
    blobMocks.get.mockResolvedValueOnce(blobResponse(entries));

    await appendAuditEntry({
      id: "70164137-f515-40b9-be69-d059f433bf21",
      actor: "admin",
      action: "update",
      entity: "shows",
      entityId: "70164137-f515-40b9-be69-d059f433bf21",
      createdAt: "2026-02-01T00:00:00Z",
    });

    const written = JSON.parse(blobMocks.put.mock.calls[0]?.[1] as string) as unknown[];
    expect(written).toHaveLength(100);
    blobMocks.get.mockResolvedValueOnce(blobResponse(written));
    await expect(readAudit()).resolves.toHaveLength(100);
  });

  it("does not write when a mutation changes nothing", async () => {
    blobMocks.get.mockResolvedValueOnce(blobResponse([SHOW]));
    const result = await mutateShows((shows) => ({ data: shows, result: "unchanged" }));
    expect(result).toBe("unchanged");
    expect(blobMocks.put).not.toHaveBeenCalled();
  });

  it("refuses to overwrite a stored document that has no etag", async () => {
    blobMocks.get.mockResolvedValueOnce(blobResponse([SHOW], ""));
    await expect(mutateShows((shows) => ({ data: [...shows], result: undefined }))).rejects.toThrow(
      "no etag",
    );
    expect(blobMocks.put).not.toHaveBeenCalled();
  });

  it("treats a failed first write as a conflict only when the document now exists", async () => {
    blobMocks.get
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(blobResponse([SHOW], "etag-2"))
      .mockResolvedValueOnce(blobResponse([SHOW], "etag-2"));
    blobMocks.put
      .mockRejectedValueOnce(new blobMocks.BlobError("This blob already exists"))
      .mockResolvedValueOnce({});

    await mutateShows((shows) => ({ data: [...shows], result: undefined }));
    expect(blobMocks.put).toHaveBeenCalledTimes(2);
    expect(blobMocks.put).toHaveBeenNthCalledWith(
      1,
      "content/development/shows.json",
      expect.any(String),
      expect.objectContaining({ allowOverwrite: false }),
    );
    expect(blobMocks.put).toHaveBeenLastCalledWith(
      "content/development/shows.json",
      expect.any(String),
      expect.objectContaining({ ifMatch: "etag-2", allowOverwrite: true }),
    );
  });

  it("does not retry other Blob errors", async () => {
    blobMocks.get.mockResolvedValue(null);
    blobMocks.put.mockRejectedValueOnce(new blobMocks.BlobError("Access denied"));
    await expect(mutateShows(() => ({ data: [SHOW], result: undefined }))).rejects.toThrow(
      "Access denied",
    );
    expect(blobMocks.put).toHaveBeenCalledTimes(1);

    blobMocks.get.mockResolvedValue(blobResponse([SHOW]));
    blobMocks.put.mockRejectedValueOnce(new blobMocks.BlobError("Store suspended"));
    await expect(mutateShows((shows) => ({ data: [...shows], result: undefined }))).rejects.toThrow(
      "Store suspended",
    );
    expect(blobMocks.put).toHaveBeenCalledTimes(2);
  });

  it("gives up with a conflict error after repeated precondition failures", async () => {
    blobMocks.get.mockImplementation(async () => blobResponse([SHOW]));
    blobMocks.put.mockRejectedValue(new blobMocks.BlobPreconditionFailedError());
    await expect(
      mutateShows((shows) => ({ data: [...shows], result: undefined })),
    ).rejects.toBeInstanceOf(ContentConflictError);
    expect(blobMocks.put).toHaveBeenCalledTimes(4);
  });

  it("drops legacy non-https optional links and skips unreadable records on read", async () => {
    blobMocks.get.mockResolvedValueOnce(
      blobResponse([
        { ...SHOW, ticketUrl: "http://tickets.example.com", hasHappened: true },
        { ...SHOW, id: "not-a-uuid" },
      ]),
    );
    const shows = await readShows();
    expect(shows).toHaveLength(1);
    expect(shows[0]).not.toHaveProperty("ticketUrl");
    expect(shows[0]?.hasHappened).toBe(true);

    blobMocks.get.mockResolvedValueOnce(
      blobResponse([
        MERCH,
        { ...MERCH, id: "9b952b5b-569b-4684-939f-37606bb5102c", href: "javascript:alert(1)" },
      ]),
    );
    await expect(readMerch()).resolves.toEqual([MERCH]);
  });

  it("keeps unreadable records in storage when the list is written back", async () => {
    const broken = {
      ...MERCH,
      id: "9b952b5b-569b-4684-939f-37606bb5102c",
      href: "http://old.example.com",
    };
    blobMocks.get.mockResolvedValueOnce(blobResponse([MERCH, broken]));
    await mutateMerch((items) => ({
      data: items.map((item) => ({ ...item, name: "Hoodie" })),
      result: undefined,
    }));
    expect(written()).toEqual([{ ...MERCH, name: "Hoodie" }, broken]);
  });

  it("does not store a date-derived happened flag", async () => {
    const pastShow = { ...SHOW, date: "2020-01-01T20:00:00+02:00" };
    blobMocks.get.mockResolvedValueOnce(blobResponse([pastShow]));
    await mutateShows((shows) => ({ data: [...shows], result: undefined }));
    expect(written()[0]).not.toHaveProperty("hasHappened");
  });

  it("repairs legacy settings links instead of failing the whole document", async () => {
    blobMocks.get.mockResolvedValueOnce(
      blobResponse({
        hero: {},
        widgets: [],
        release: { title: "Song", href: "http://example.com/listen" },
        footer: { contactEmail: "band@example.com" },
        socials: [
          { label: "Instagram", href: "https://instagram.com/band" },
          { label: "TikTok", href: "http://tiktok.com/@band" },
        ],
      }),
    );
    const settings = await readSettings();
    expect(settings.release.href).toMatch(/^https:\/\//);
    expect(settings.socials).toEqual([{ label: "Instagram", href: "https://instagram.com/band" }]);
  });

  it("appends an audit entry only once when the append is replayed", async () => {
    const entry = {
      id: "70164137-f515-40b9-be69-d059f433bf21",
      actor: "admin",
      action: "update" as const,
      entity: "shows" as const,
      entityId: "70164137-f515-40b9-be69-d059f433bf21",
      createdAt: "2026-02-01T00:00:00Z",
    };
    blobMocks.get.mockResolvedValueOnce(blobResponse([entry]));
    await appendAuditEntry(entry);
    expect(blobMocks.put).not.toHaveBeenCalled();
  });

  it("retries audit appends under contention more than content writes", async () => {
    blobMocks.get.mockImplementation(async () => blobResponse([]));
    blobMocks.put
      .mockRejectedValueOnce(new blobMocks.BlobPreconditionFailedError())
      .mockRejectedValueOnce(new blobMocks.BlobPreconditionFailedError())
      .mockRejectedValueOnce(new blobMocks.BlobPreconditionFailedError())
      .mockRejectedValueOnce(new blobMocks.BlobPreconditionFailedError())
      .mockResolvedValueOnce({});
    await appendAuditEntry({
      id: "70164137-f515-40b9-be69-d059f433bf21",
      actor: "admin",
      action: "update",
      entity: "shows",
      entityId: "70164137-f515-40b9-be69-d059f433bf21",
      createdAt: "2026-02-01T00:00:00Z",
    });
    expect(blobMocks.put).toHaveBeenCalledTimes(5);
  });
});

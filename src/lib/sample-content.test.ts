import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const blobMocks = vi.hoisted(() => {
  class BlobError extends Error {}
  class BlobPreconditionFailedError extends BlobError {}
  return { BlobError, BlobPreconditionFailedError, get: vi.fn(), put: vi.fn() };
});

vi.mock("@vercel/blob", () => blobMocks);

import { merchItemSchema, showSchema, siteSettingsSchema } from "@/content/schema";
import { mutateShows, readAudit, readMerch, readSettings, readShows } from "@/lib/content-store";
import { isReadOnlyDeployment, ReadOnlyDeploymentError } from "@/lib/runtime-environment";
import { isSampleContentMode } from "@/lib/sample-content";
import { getResolvedHasHappened } from "@/lib/shows";

describe("sample content mode", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    delete process.env.VERCEL_ENV;
    delete process.env.CONTENT_BLOB_READ_WRITE_TOKEN;
    process.env.BANDLAND_SAMPLE_CONTENT = "1";
  });

  afterEach(() => {
    delete process.env.BANDLAND_SAMPLE_CONTENT;
    delete process.env.VERCEL_ENV;
  });

  it("is opt-in and never active on a Production or Preview deployment", () => {
    expect(isSampleContentMode()).toBe(true);
    process.env.BANDLAND_SAMPLE_CONTENT = "0";
    expect(isSampleContentMode()).toBe(false);
    delete process.env.BANDLAND_SAMPLE_CONTENT;
    expect(isSampleContentMode()).toBe(false);
    for (const env of ["production", "preview"]) {
      process.env.BANDLAND_SAMPLE_CONTENT = "1";
      process.env.VERCEL_ENV = env;
      expect(isSampleContentMode()).toBe(false);
    }
    // A pulled .env.local can carry VERCEL_ENV=development; the flag still wins locally.
    process.env.VERCEL_ENV = "development";
    expect(isSampleContentMode()).toBe(true);
  });

  it("serves valid content without touching Blob storage", async () => {
    const [shows, merch, settings, audit] = await Promise.all([
      readShows(),
      readMerch(),
      readSettings(),
      readAudit(),
    ]);

    expect(shows.length).toBeGreaterThan(1);
    shows.forEach((show) => showSchema.parse(show));
    expect(merch.length).toBeGreaterThan(0);
    merch.forEach((item) => merchItemSchema.parse(item));
    siteSettingsSchema.parse(settings);
    expect(audit).toEqual([]);
    expect(blobMocks.get).not.toHaveBeenCalled();
  });

  it("always has upcoming and past shows, relative to now", async () => {
    const shows = await readShows();
    const states = shows.map((show) => getResolvedHasHappened(show));
    expect(states).toContain(true);
    expect(states).toContain(false);
  });

  it("is read-only, so the admin and upload route refuse writes", async () => {
    expect(isReadOnlyDeployment()).toBe(true);
    const write = mutateShows((shows) => ({ data: [...shows], result: null }));
    await expect(write).rejects.toThrow(ReadOnlyDeploymentError);
    await expect(write).rejects.toThrow("Sample content is read-only.");
    expect(blobMocks.put).not.toHaveBeenCalled();
  });
});

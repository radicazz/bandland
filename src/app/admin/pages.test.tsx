import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import DashboardPage from "./(protected)/dashboard/page";
import MerchEditPage from "./(protected)/merch/[id]/page";
import MerchNewPage from "./(protected)/merch/new/page";
import MerchPage from "./(protected)/merch/page";
import SettingsPage from "./(protected)/settings/page";
import ShowEditPage from "./(protected)/shows/[id]/page";
import ShowNewPage from "./(protected)/shows/new/page";
import ShowsPage from "./(protected)/shows/page";
import { readAudit, readShows } from "@/lib/content-store";

const mocks = vi.hoisted(() => ({ auth: vi.fn() }));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
  notFound: () => {
    throw new Error("not-found");
  },
}));
vi.mock("@/lib/content-store", () => ({
  readShows: vi.fn(async () => []),
  readMerch: vi.fn(async () => []),
  readSettings: vi.fn(),
  readAudit: vi.fn(async () => []),
}));
vi.mock("@/lib/admin-actions", () => ({
  deleteShowAction: vi.fn(),
  deleteMerchAction: vi.fn(),
  updateShowAction: vi.fn(),
  createShowAction: vi.fn(),
  updateMerchAction: vi.fn(),
  createMerchAction: vi.fn(),
  updateSettingsAction: vi.fn(),
}));
vi.mock("@/lib/media-store", () => ({ getMediaUploadPrefix: () => "media/test/" }));

beforeEach(() => {
  mocks.auth.mockResolvedValue({ user: { name: "Admin" } });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const searchParams = Promise.resolve({});
const params = Promise.resolve({ id: "x" });

describe("protected admin pages", () => {
  it.each([
    ["dashboard", () => DashboardPage()],
    ["shows", () => ShowsPage({ searchParams })],
    ["new show", () => ShowNewPage()],
    ["edit show", () => ShowEditPage({ params })],
    ["merch", () => MerchPage({ searchParams })],
    ["new merch", () => MerchNewPage()],
    ["edit merch", () => MerchEditPage({ params })],
    ["settings", () => SettingsPage({ searchParams })],
  ])("redirects signed-out visitors from %s before reading content", async (_name, page) => {
    mocks.auth.mockResolvedValue(null);
    await expect(page()).rejects.toThrow("redirect:/admin");
    expect(readShows).not.toHaveBeenCalled();
  });

  it("says the activity log is unavailable instead of claiming no changes", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(readAudit).mockRejectedValueOnce(new Error("storage"));
    render(await DashboardPage());

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Dashboard");
    expect(screen.getByText(/activity log unavailable/i)).toBeInTheDocument();
    expect(screen.queryByText("No changes recorded yet.")).not.toBeInTheDocument();
  });

  it("names the show in the list actions", async () => {
    vi.mocked(readShows).mockResolvedValueOnce([
      {
        id: "70164137-f515-40b9-be69-d059f433bf21",
        date: "2099-03-15T20:00:00+02:00",
        hasHappened: false,
        venue: "Mercury Live",
        city: "Gqeberha",
        ticketUrl: "https://example.com/tickets",
        createdAt: "2026-01-21T00:00:00Z",
        updatedAt: "2026-01-21T00:00:00Z",
      },
    ]);
    render(await ShowsPage({ searchParams }));

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Shows");
    expect(screen.getByRole("link", { name: /^Edit Mercury Live, / })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Delete Mercury Live, / })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /^Ticket link: Mercury Live, .*opens in a new tab/ }),
    ).toBeInTheDocument();
  });
});

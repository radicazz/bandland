import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SettingsForm } from "./SettingsForm";
import { getDefaultSettings } from "@/content/settings-defaults";

afterEach(cleanup);

const action = async () => ({ status: "idle" as const });

describe("SettingsForm", () => {
  it("posts the stored version, or an empty one for defaults", () => {
    const updatedAt = "2026-01-21T16:47:08.839Z";
    const { container, unmount } = render(
      <SettingsForm action={action} settings={{ ...getDefaultSettings(), updatedAt }} />,
    );
    expect(container.querySelector('input[name="version"]')).toHaveValue(updatedAt);
    unmount();

    const defaults = render(<SettingsForm action={action} settings={getDefaultSettings()} />);
    expect(defaults.container.querySelector('input[name="version"]')).toHaveValue("");
  });

  it("links errors for inputs, including platform names with spaces", async () => {
    const failing = vi.fn(async () => ({
      status: "error" as const,
      message: "Please correct the highlighted fields.",
      fieldErrors: { "social:Apple Music": "Bad link", widgets: "Bad widgets" },
    }));
    render(<SettingsForm action={failing} settings={getDefaultSettings()} />);
    fireEvent.submit(screen.getByRole("button", { name: "Save settings" }).closest("form")!);
    await screen.findByText("Bad link");

    expect(screen.getByLabelText("Apple Music")).toHaveAccessibleDescription("Bad link");
    expect(screen.getByRole("group", { name: "Home page widgets" })).toHaveAccessibleDescription(
      /Bad widgets/,
    );
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
});

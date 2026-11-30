import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AdminNotice } from "./AdminNotice";

afterEach(cleanup);

describe("AdminNotice", () => {
  it.each([
    ["created", "Show created successfully."],
    ["updated", "Show updated successfully."],
    ["deleted", "Show deleted successfully."],
  ])("reports a successful %s action", async (value, message) => {
    render(<AdminNotice value={value} entity="Show" />);
    const region = screen.getByRole("status");
    expect(region).toBeEmptyDOMElement();
    await waitFor(() => expect(region).toHaveTextContent(message));
  });

  it.each([
    ["read-only", /read-only\. The merch item was not deleted/],
    ["delete-failed", /merch item could not be deleted/],
  ])("reports a %s delete error as an alert", async (error, message) => {
    render(<AdminNotice error={error} entity="Merch item" />);
    const region = screen.getByRole("alert");
    await waitFor(() => expect(region).toHaveTextContent(message));
  });

  it("does not render for unknown status values", () => {
    render(<AdminNotice value="unexpected" error="unexpected" entity="Show" />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

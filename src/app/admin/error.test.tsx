import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AdminError from "./error";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("admin error boundary", () => {
  it("shows an admin message with the reference and retries", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const retry = vi.fn();
    render(
      <AdminError error={Object.assign(new Error("x"), { digest: "abc123" })} retry={retry} />,
    );

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Something went wrong");
    expect(screen.getByText("Reference: abc123")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });
});

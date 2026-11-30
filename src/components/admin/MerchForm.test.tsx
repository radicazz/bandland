import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { MerchForm } from "./MerchForm";

afterEach(cleanup);

const action = async () => ({ status: "idle" as const });
const item = {
  id: "70164137-f515-40b9-be69-d059f433bf21",
  name: "Tour shirt",
  price: "R250",
  href: "https://example.com/shirt",
  createdAt: "2026-01-21T00:00:00Z",
  updatedAt: "2026-01-21T16:47:08.839Z",
};

describe("MerchForm", () => {
  it("posts the version only when editing", () => {
    const { container, unmount } = render(
      <MerchForm action={action} submitLabel="Save changes" initialValues={item} />,
    );
    expect(container.querySelector('input[name="version"]')).toHaveValue(item.updatedAt);
    expect(screen.getByLabelText("Name")).toHaveValue("Tour shirt");
    unmount();

    const created = render(<MerchForm action={action} submitLabel="Create merch" />);
    expect(created.container.querySelector('input[name="version"]')).not.toBeInTheDocument();
  });
});

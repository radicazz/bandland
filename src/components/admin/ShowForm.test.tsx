import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ShowForm } from "./ShowForm";
import type { Show } from "@/content/schema";
import { translations } from "@/i18n/translations";
import type { AdminFormState } from "@/lib/admin-form-state";

afterEach(() => {
  cleanup();
});

const noopAction = async () => ({ status: "idle" as const });

const baseShow: Show = {
  id: "70164137-f515-40b9-be69-d059f433bf21",
  date: "2026-03-15T20:00:00+02:00",
  hasHappened: true,
  timeFrame: "6pm - late",
  venue: "The Waiting Room",
  city: "Cape Town, WC",
  price: "R200",
  priceOnline: "R180",
  priceDoor: "R220",
  ticketUrl: "https://example.com/tickets/show-1",
  imageUrl: "https://example.com/images/shows/waiting-room.jpg",
  createdAt: "2026-01-21T00:00:00Z",
  updatedAt: "2026-01-21T16:47:08.839Z",
};

describe("ShowForm", () => {
  it.each([
    { stored: "2027-07-24T18:30:00Z", date: "2027-07-24", time: "20:30" },
    { stored: "2027-07-24T23:30:00Z", date: "2027-07-25", time: "01:30" },
    { stored: "2027-07-24T21:30:00+03:00", date: "2027-07-24", time: "20:30" },
    { stored: "2027-07-24T20:30:00+02:00", date: "2027-07-24", time: "20:30" },
  ])(
    "preserves $stored when resaving without changing the time",
    async ({ stored, date, time }) => {
      const action = vi.fn(async (_state: AdminFormState, formData: FormData) => {
        expect(Date.parse(String(formData.get("date")))).toBe(Date.parse(stored));
        return { status: "idle" as const };
      });
      render(
        <ShowForm
          action={action}
          labels={translations.en.shows}
          locale="en"
          submitLabel="Save changes"
          initialValues={{ ...baseShow, date: stored }}
        />,
      );
      expect(screen.getByLabelText(/^date$/i)).toHaveValue(date);
      expect(screen.getByLabelText(/^time$/i)).toHaveValue(time);
      fireEvent.submit(screen.getByRole("button", { name: "Save changes" }).closest("form")!);
      await waitFor(() => expect(action).toHaveBeenCalledOnce());
    },
  );
  it("keeps edited fields and preview after a rejected save", async () => {
    const action = vi.fn(async () => ({
      status: "error" as const,
      message: "Save rejected",
      fieldErrors: { venue: "Check this venue" },
    }));
    render(
      <ShowForm
        action={action}
        labels={translations.en.shows}
        locale="en"
        submitLabel="Save changes"
        initialValues={baseShow}
      />,
    );
    const venue = screen.getByLabelText(/^venue/i);
    fireEvent.change(venue, { target: { value: "Mercury Live" } });
    fireEvent.submit(screen.getByRole("button", { name: "Save changes" }).closest("form")!);
    await screen.findByText("Save rejected");
    expect(venue).toHaveValue("Mercury Live");
    // Focus moves in an effect, which can run just after the message appears.
    await waitFor(() => expect(venue).toHaveFocus());
    expect(screen.getByText("Mercury Live", { selector: "p" })).toBeInTheDocument();
  });

  it("renders the has happened checkbox unchecked by default for new shows", () => {
    render(
      <ShowForm
        action={noopAction}
        labels={translations.en.shows}
        locale="en"
        submitLabel="Create show"
      />,
    );

    const checkbox = screen.getByRole("checkbox", { name: /already happened/i });
    expect(checkbox).not.toBeChecked();
    expect(document.querySelector('input[name="version"]')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/time frame/i)).toHaveValue("");
    expect(screen.getByLabelText(/online price/i)).toHaveValue("");
    expect(screen.getByLabelText(/door price/i)).toHaveValue("");
  });

  it("renders existing show status and pricing fields when editing", () => {
    render(
      <ShowForm
        action={noopAction}
        labels={translations.en.shows}
        locale="en"
        submitLabel="Save changes"
        initialValues={baseShow}
      />,
    );

    const checkbox = screen.getByRole("checkbox", { name: /already happened/i });
    expect(checkbox).toBeChecked();
    expect(document.querySelector('input[name="version"]')).toHaveValue(baseShow.updatedAt);
    expect(screen.getByLabelText(/time frame/i)).toHaveValue("6pm - late");
    expect(screen.getByLabelText(/online price/i)).toHaveValue("R180");
    expect(screen.getByLabelText(/door price/i)).toHaveValue("R220");
    expect(screen.getByLabelText(/general price/i)).toHaveValue("R200");
  });

  it("leaves the manual tick off for a past show that was never ticked", () => {
    render(
      <ShowForm
        action={noopAction}
        labels={translations.en.shows}
        locale="en"
        submitLabel="Save changes"
        initialValues={{ ...baseShow, date: "2020-03-15T20:00:00+02:00", hasHappened: false }}
      />,
    );

    expect(screen.getByRole("checkbox", { name: /already happened/i })).not.toBeChecked();
  });

  it("links field errors to their inputs and announces only the form message", async () => {
    const action = vi.fn(async () => ({
      status: "error" as const,
      message: "Please correct the highlighted fields.",
      fieldErrors: { date: "Bad date", venue: "Bad venue", city: "Bad city" },
    }));
    render(
      <ShowForm
        action={action}
        labels={translations.en.shows}
        locale="en"
        submitLabel="Save changes"
        initialValues={baseShow}
      />,
    );
    fireEvent.submit(screen.getByRole("button", { name: "Save changes" }).closest("form")!);
    await screen.findByText("Bad venue");

    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByLabelText("Venue")).toHaveAccessibleName("Venue");
    expect(screen.getByLabelText("Venue")).toHaveAccessibleDescription("Bad venue");
    for (const label of ["Date", "Time"]) {
      expect(screen.getByLabelText(label)).toHaveAccessibleDescription(/Bad date Timezone: SAST/);
    }
  });

  it("shows and focuses a save conflict that has no field errors", async () => {
    const message = "This show changed since you opened it. Reload and try again.";
    const action = vi.fn(async () => ({ status: "error" as const, message }));
    render(
      <ShowForm
        action={action}
        labels={translations.en.shows}
        locale="en"
        submitLabel="Save changes"
        initialValues={baseShow}
      />,
    );
    fireEvent.submit(screen.getByRole("button", { name: "Save changes" }).closest("form")!);

    await waitFor(() => expect(screen.getByRole("alert")).toHaveFocus());
    expect(screen.getByRole("alert")).toHaveTextContent(message);
  });

  it("updates the public show card preview while fields change", () => {
    render(
      <ShowForm
        action={noopAction}
        labels={translations.en.shows}
        locale="en"
        submitLabel="Create show"
      />,
    );

    fireEvent.change(screen.getByLabelText(/^venue/i), { target: { value: "Mercury Live" } });
    fireEvent.change(screen.getByLabelText(/^city/i), { target: { value: "Cape Town" } });
    fireEvent.change(screen.getByLabelText(/^date/i), { target: { value: "2027-07-24" } });
    fireEvent.change(screen.getByLabelText(/^time$/i), { target: { value: "20:30" } });
    fireEvent.change(screen.getByLabelText(/online price/i), { target: { value: "R180" } });
    fireEvent.change(screen.getByLabelText(/ticket url/i), {
      target: { value: "https://tickets.example.com/mercury" },
    });

    expect(screen.getAllByText("Mercury Live")).toHaveLength(1);
    expect(screen.getAllByText("Cape Town")).toHaveLength(1);
    expect(screen.getByText(/Saturday, 24 July 2027/i)).toBeInTheDocument();
    expect(screen.getByText("R180")).toBeInTheDocument();
    expect(screen.getByLabelText("Tickets preview")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Tickets" })).not.toBeInTheDocument();
  });
});

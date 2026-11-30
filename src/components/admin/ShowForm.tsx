"use client";

import { startTransition, type FormEvent, useActionState, useId, useRef, useState } from "react";

import { ShowCard, type ShowCardDetails } from "@/components/ShowCard";
import {
  describedBy,
  Field,
  FieldError,
  FormError,
  SubmitButton,
  adminInputClassName as inputBase,
  useFocusOnError,
} from "@/components/admin/FormControls";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import type { Show } from "@/content/schema";
import type { Locale, Translations } from "@/i18n/translations";
import { initialAdminFormState, type AdminFormState } from "@/lib/admin-form-state";
import { combineShowDateTime, getShowDateTimeFields } from "@/lib/formatters";
import { submitAdminFormWithImage } from "@/lib/admin-image-upload";
import { getResolvedHasHappened } from "@/lib/shows";

type ShowFormProps = {
  action: (prevState: AdminFormState, formData: FormData) => Promise<AdminFormState>;
  initialValues?: Show;
  labels: Translations["shows"];
  locale: Locale;
  submitLabel: string;
  uploadPrefix?: string;
};

type ShowDraft = {
  showDate: string;
  showTime: string;
  hasHappened: boolean;
  isPast: boolean;
  venue: string;
  city: string;
  timeFrame: string;
  price: string;
  priceOnline: string;
  priceDoor: string;
  ticketUrl: string;
};

function optionalDraftValue(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed || undefined;
}

function createInitialDraft(initialValues: Show | undefined): ShowDraft {
  const parsedDateTime = initialValues?.date
    ? getShowDateTimeFields(initialValues.date)
    : { date: "", time: "" };

  return {
    showDate: parsedDateTime.date,
    showTime: parsedDateTime.time,
    hasHappened: initialValues?.hasHappened === true,
    isPast: initialValues ? getResolvedHasHappened(initialValues) : false,
    venue: initialValues?.venue ?? "",
    city: initialValues?.city ?? "",
    timeFrame: initialValues?.timeFrame ?? "",
    price: initialValues?.price ?? "",
    priceOnline: initialValues?.priceOnline ?? "",
    priceDoor: initialValues?.priceDoor ?? "",
    ticketUrl: initialValues?.ticketUrl ?? "",
  };
}

function createDraftFromFormData(formData: FormData, saved: Show | undefined): ShowDraft {
  const showDate = String(formData.get("showDate") ?? "");
  const showTime = String(formData.get("showTime") ?? "");
  const hasHappened = formData.get("hasHappened") === "on";
  const combinedDate = showDate && showTime ? combineShowDateTime(showDate, showTime) : "";

  // Mirrors the save: a stored tick is dropped when the show moves to an upcoming date.
  const clearsSavedTick =
    saved?.hasHappened === true &&
    combinedDate !== "" &&
    Date.parse(combinedDate) !== Date.parse(saved.date) &&
    !getResolvedHasHappened({ date: combinedDate });

  return {
    showDate,
    showTime,
    hasHappened,
    isPast: !clearsSavedTick && getResolvedHasHappened({ date: combinedDate, hasHappened }),
    venue: String(formData.get("venue") ?? ""),
    city: String(formData.get("city") ?? ""),
    timeFrame: String(formData.get("timeFrame") ?? ""),
    price: String(formData.get("price") ?? ""),
    priceOnline: String(formData.get("priceOnline") ?? ""),
    priceDoor: String(formData.get("priceDoor") ?? ""),
    ticketUrl: String(formData.get("ticketUrl") ?? ""),
  };
}

export function ShowForm({
  action,
  initialValues,
  labels,
  locale,
  submitLabel,
  uploadPrefix = "media/development/shows/",
}: ShowFormProps) {
  const [state, formAction, pending] = useActionState(
    (previousState: AdminFormState, formData: FormData) =>
      submitAdminFormWithImage({ action, previousState, formData, uploadPrefix }),
    initialAdminFormState,
  );
  const hasHappenedId = useId();
  const hasHappenedHintId = useId();
  const previewHeadingId = useId();
  const dateId = useId();
  const timeId = useId();
  const dateErrorId = useId();
  const timezoneHintId = useId();
  const pricingHintId = useId();
  // Fixed at mount: it must describe the data these fields were filled from.
  const [version] = useState(initialValues?.updatedAt);
  const formRef = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState<ShowDraft>(() => createInitialDraft(initialValues));
  const [previewImageUrl, setPreviewImageUrl] = useState<string | undefined>(
    initialValues?.imageUrl,
  );

  const parsedDateTime = {
    date: draft.showDate,
    time: draft.showTime,
  };

  useFocusOnError(state, formRef);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    const date = formData.get("showDate") as string;
    const time = formData.get("showTime") as string;

    if (date && time) {
      const combinedDateTime = combineShowDateTime(date, time);
      formData.set("date", combinedDateTime);
    }

    formData.delete("showDate");
    formData.delete("showTime");

    startTransition(() => formAction(formData));
  };

  const handleDraftChange = (event: FormEvent<HTMLFormElement>) => {
    setDraft(createDraftFromFormData(new FormData(event.currentTarget), initialValues));
  };

  const previewShow: ShowCardDetails = {
    date:
      draft.showDate && draft.showTime
        ? combineShowDateTime(draft.showDate, draft.showTime)
        : "Choose a date and time",
    venue: optionalDraftValue(draft.venue) ?? "Venue name",
    city: optionalDraftValue(draft.city) ?? "City",
    timeFrame: optionalDraftValue(draft.timeFrame),
    price: optionalDraftValue(draft.price),
    priceOnline: optionalDraftValue(draft.priceOnline),
    priceDoor: optionalDraftValue(draft.priceDoor),
    ticketUrl: optionalDraftValue(draft.ticketUrl),
    imageUrl: previewImageUrl,
  };

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      onChange={handleDraftChange}
      className="mt-6 grid gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)] lg:items-start"
    >
      <FormError message={state.message} className="lg:col-span-2" />

      {initialValues?.id ? (
        <>
          <input type="hidden" name="id" value={initialValues.id} />
          <input type="hidden" name="version" value={version} />
        </>
      ) : null}

      <div className="grid min-w-0 gap-5 sm:gap-6">
        <fieldset className="grid gap-4 border-2 border-text p-4 sm:grid-cols-2 sm:p-5">
          <legend className="mb-2 px-1 text-sm font-bold text-text">Show Date & Time</legend>

          <div>
            <label htmlFor={dateId} className="block text-sm font-medium text-text-muted">
              Date
            </label>
            <input
              id={dateId}
              type="date"
              name="showDate"
              required
              defaultValue={parsedDateTime.date}
              className={`${inputBase} ${state.fieldErrors?.date ? "border-highlight" : "border-text"} tabular-nums`}
              aria-invalid={Boolean(state.fieldErrors?.date)}
              aria-describedby={describedBy(
                Boolean(state.fieldErrors?.date) && dateErrorId,
                timezoneHintId,
              )}
            />
          </div>

          <div>
            <label htmlFor={timeId} className="block text-sm font-medium text-text-muted">
              Time
            </label>
            <input
              id={timeId}
              type="time"
              name="showTime"
              required
              defaultValue={parsedDateTime.time}
              className={`${inputBase} ${state.fieldErrors?.date ? "border-highlight" : "border-text"} tabular-nums`}
              aria-invalid={Boolean(state.fieldErrors?.date)}
              aria-describedby={describedBy(
                Boolean(state.fieldErrors?.date) && dateErrorId,
                timezoneHintId,
              )}
            />
          </div>

          {state.fieldErrors?.date ? (
            <div className="sm:col-span-2">
              <FieldError id={dateErrorId} message={state.fieldErrors.date} />
            </div>
          ) : null}

          <p id={timezoneHintId} className="text-xs text-text-dim sm:col-span-2">
            Timezone: SAST (UTC+02:00)
          </p>
        </fieldset>

        <fieldset className="border-2 border-text p-4 sm:p-5">
          <legend className="px-1 text-sm font-bold text-text">Show Status</legend>
          <label htmlFor={hasHappenedId} className="mt-2 flex min-h-11 items-center gap-3">
            <input
              id={hasHappenedId}
              name="hasHappened"
              type="checkbox"
              value="on"
              defaultChecked={initialValues?.hasHappened === true}
              aria-describedby={hasHappenedHintId}
              className="h-5 w-5 shrink-0 accent-[var(--highlight)]"
            />
            <span className="text-sm font-medium text-text">Mark as already happened</span>
          </label>
          <p id={hasHappenedHintId} className="mt-1 text-xs text-text-muted">
            Shows move to past on their own at 04:00 the morning after the show date. Tick this only
            to move a show to past early. Saving a ticked show with a new upcoming date clears an
            earlier tick.
          </p>
        </fieldset>

        <Field label="Venue" error={state.fieldErrors?.venue}>
          {(control) => (
            <input
              {...control}
              name="venue"
              required
              defaultValue={initialValues?.venue ?? ""}
              placeholder="The Waiting Room"
            />
          )}
        </Field>

        <Field label="City" error={state.fieldErrors?.city}>
          {(control) => (
            <input
              {...control}
              name="city"
              required
              defaultValue={initialValues?.city ?? ""}
              placeholder="Cape Town, WC"
            />
          )}
        </Field>

        <Field
          label="Time Frame (optional)"
          error={state.fieldErrors?.timeFrame}
          hint="Freeform display text for the event window or running time."
        >
          {(control) => (
            <input
              {...control}
              name="timeFrame"
              defaultValue={initialValues?.timeFrame ?? ""}
              placeholder="6pm - late or 6pm - 8pm"
            />
          )}
        </Field>

        <fieldset
          aria-describedby={pricingHintId}
          className="grid gap-4 border-2 border-text p-4 sm:grid-cols-2 sm:p-5"
        >
          <legend className="px-1 text-sm font-bold text-text">Ticket Pricing</legend>

          <Field label="Online Price (optional)" error={state.fieldErrors?.priceOnline}>
            {(control) => (
              <input
                {...control}
                className={`${control.className} tabular-nums`}
                name="priceOnline"
                defaultValue={initialValues?.priceOnline ?? ""}
                placeholder="R180 pre-sale"
              />
            )}
          </Field>

          <Field label="Door Price (optional)" error={state.fieldErrors?.priceDoor}>
            {(control) => (
              <input
                {...control}
                className={`${control.className} tabular-nums`}
                name="priceDoor"
                defaultValue={initialValues?.priceDoor ?? ""}
                placeholder="R220 at the door"
              />
            )}
          </Field>

          <p id={pricingHintId} className="text-xs text-text-dim sm:col-span-2">
            Split prices will display with icons on the public shows page. If these are empty, the
            general price below is used as a fallback.
          </p>
        </fieldset>

        <Field label="General Price (optional fallback)" error={state.fieldErrors?.price}>
          {(control) => (
            <input
              {...control}
              className={`${control.className} tabular-nums`}
              name="price"
              defaultValue={initialValues?.price ?? ""}
              placeholder="R200 or Free"
            />
          )}
        </Field>

        <Field label="Ticket URL (optional)" error={state.fieldErrors?.ticketUrl}>
          {(control) => (
            <input
              {...control}
              name="ticketUrl"
              type="url"
              inputMode="url"
              spellCheck={false}
              defaultValue={initialValues?.ticketUrl ?? ""}
              placeholder="https://tickets.example.com/show"
            />
          )}
        </Field>

        <ImageUploadField
          label="Show photo (optional)"
          currentImageUrl={initialValues?.imageUrl}
          error={state.fieldErrors?.image}
          previewVariant="poster"
          onPreviewChange={setPreviewImageUrl}
        />
      </div>

      <aside
        aria-labelledby={previewHeadingId}
        className="min-w-0 border-2 border-dashed border-text p-4 sm:p-5 lg:sticky lg:top-20"
      >
        <p className="kicker text-highlight">Live preview</p>
        <h2 id={previewHeadingId} className="mt-2 text-base font-semibold text-text">
          Public show card
        </h2>
        <p className="mt-2 text-xs leading-5 text-text-muted">
          This matches the show card visitors will see. Ticket links are disabled while editing.
        </p>
        {/* The preview follows the visitor's language, unlike the rest of admin. */}
        <div lang={locale} className="mt-4">
          <ShowCard
            show={previewShow}
            locale={locale}
            labels={labels}
            isPast={draft.isPast}
            previewOnly
          />
        </div>
      </aside>

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-4 border-2 border-text bg-bg p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0 lg:col-start-1">
        <SubmitButton label={submitLabel} pending={pending} />
      </div>
    </form>
  );
}

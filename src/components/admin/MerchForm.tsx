"use client";

import { startTransition, type FormEvent, useActionState, useRef, useState } from "react";

import { Field, FormError, SubmitButton, useFocusOnError } from "@/components/admin/FormControls";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import type { MerchItem } from "@/content/schema";
import { initialAdminFormState, type AdminFormState } from "@/lib/admin-form-state";
import { submitAdminFormWithImage } from "@/lib/admin-image-upload";

type MerchFormProps = {
  action: (prevState: AdminFormState, formData: FormData) => Promise<AdminFormState>;
  initialValues?: MerchItem;
  submitLabel: string;
  uploadPrefix?: string;
};

export function MerchForm({
  action,
  initialValues,
  submitLabel,
  uploadPrefix = "media/development/merch/",
}: MerchFormProps) {
  const [state, formAction, pending] = useActionState(
    (previousState: AdminFormState, formData: FormData) =>
      submitAdminFormWithImage({ action, previousState, formData, uploadPrefix }),
    initialAdminFormState,
  );
  const formRef = useRef<HTMLFormElement>(null);

  // Fixed at mount: it must describe the data these fields were filled from.
  const [version] = useState(initialValues?.updatedAt);

  useFocusOnError(state, formRef);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  };

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="mt-6 grid gap-5 sm:gap-6">
      <FormError message={state.message} />

      {initialValues?.id ? (
        <>
          <input type="hidden" name="id" value={initialValues.id} />
          <input type="hidden" name="version" value={version} />
        </>
      ) : null}

      <Field label="Name" error={state.fieldErrors?.name}>
        {(control) => (
          <input
            {...control}
            name="name"
            required
            defaultValue={initialValues?.name ?? ""}
            placeholder="Tour T-Shirt"
          />
        )}
      </Field>

      <Field label="Description (optional)" error={state.fieldErrors?.description}>
        {(control) => (
          <textarea
            {...control}
            className={`${control.className} min-h-28 resize-y`}
            name="description"
            rows={3}
            defaultValue={initialValues?.description ?? ""}
            placeholder="Short copy for the merch detail."
          />
        )}
      </Field>

      <Field label="Price" error={state.fieldErrors?.price}>
        {(control) => (
          <input
            {...control}
            className={`${control.className} tabular-nums`}
            name="price"
            required
            defaultValue={initialValues?.price ?? ""}
            placeholder="R450"
          />
        )}
      </Field>

      <Field label="Link URL" error={state.fieldErrors?.href}>
        {(control) => (
          <input
            {...control}
            name="href"
            type="url"
            inputMode="url"
            spellCheck={false}
            required
            defaultValue={initialValues?.href ?? ""}
            placeholder="https://store.example.com/item"
          />
        )}
      </Field>

      <Field label="Label (optional)" error={state.fieldErrors?.badge}>
        {(control) => (
          <select {...control} name="badge" defaultValue={initialValues?.badge ?? ""}>
            <option value="">None</option>
            <option value="new">New</option>
            <option value="sold-out">Sold out</option>
          </select>
        )}
      </Field>

      <ImageUploadField
        label="Merch photo (optional)"
        currentImageUrl={initialValues?.imageUrl}
        error={state.fieldErrors?.image}
      />

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-4 border-2 border-text bg-bg p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <SubmitButton label={submitLabel} pending={pending} />
      </div>
    </form>
  );
}

"use client";

import {
  useActionState,
  useId,
  useRef,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";

import {
  describedBy,
  Field,
  FieldError,
  FormError,
  useFocusOnError,
} from "@/components/admin/FormControls";
import { WidgetOrderEditor } from "@/components/admin/WidgetOrderEditor";
import { SOCIAL_PLATFORMS, type SiteSettings } from "@/content/schema";
import { initialAdminFormState, type AdminFormState } from "@/lib/admin-form-state";

type SettingsFormProps = {
  action: (prevState: AdminFormState, formData: FormData) => Promise<AdminFormState>;
  settings: SiteSettings;
  readOnly?: boolean;
};

function Section({
  title,
  description,
  error,
  children,
}: {
  title: string;
  description?: string;
  /** An error about the section as a whole, not one of its inputs. */
  error?: string | undefined;
  children: ReactNode;
}) {
  const id = useId();
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  return (
    <fieldset
      aria-describedby={describedBy(
        Boolean(description) && descriptionId,
        Boolean(error) && errorId,
      )}
      className="grid gap-5 border-2 border-text p-4 sm:p-6"
    >
      <legend className="headline px-2 text-2xl">{title}</legend>
      {description ? (
        <p id={descriptionId} className="-mt-2 text-sm text-text-muted">
          {description}
        </p>
      ) : null}
      {children}
      <FieldError id={errorId} message={error} />
    </fieldset>
  );
}

export function SettingsForm({ action, settings, readOnly = false }: SettingsFormProps) {
  const [state, formAction, isActionPending] = useActionState(action, initialAdminFormState);
  const [isTransitionPending, startTransition] = useTransition();
  const isPending = isActionPending || isTransitionPending;
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state.fieldErrors ?? {};

  useFocusOnError(state, formRef);

  // Submitting through a transition (instead of the form `action` prop) stops React from
  // resetting the fields, so edits survive a validation error.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (readOnly || isPending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  };

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="mt-6 grid gap-6">
      <FormError message={state.message} />
      <input type="hidden" name="version" value={settings.updatedAt ?? ""} />

      <fieldset disabled={readOnly} className="grid min-w-0 gap-6">
        <Section
          title="Home page widgets"
          description="Choose which sections appear. Latest release stays first in this list: when it is on, it shares the top row with the next show and merch comes below. When it is off, the order of next show and merch sets which comes first."
          error={errors.widgets}
        >
          <WidgetOrderEditor initialWidgets={settings.widgets} />
        </Section>

        <Section
          title="Latest release"
          description="Shown in the red release panel on the home page. The Listen button opens the listen link."
        >
          <Field label="Title" error={errors["release.title"]}>
            {(control) => (
              <input
                {...control}
                name="releaseTitle"
                required
                defaultValue={settings.release.title}
              />
            )}
          </Field>
          <Field label="Description (optional)" error={errors["release.description"]}>
            {(control) => (
              <input
                {...control}
                name="releaseDescription"
                defaultValue={settings.release.description ?? ""}
                placeholder="Leave empty to use the default text"
              />
            )}
          </Field>
          <Field label="Listen link" error={errors["release.href"]}>
            {(control) => (
              <input
                {...control}
                name="releaseHref"
                type="url"
                inputMode="url"
                spellCheck={false}
                required
                defaultValue={settings.release.href}
                placeholder="https://..."
              />
            )}
          </Field>
          <Field
            label="Music player link (optional)"
            error={errors["release.embedUrl"]}
            hint="Adds a player under the Listen button. Use a Spotify track, album or playlist link, or an Apple Music embed link (embed.music.apple.com). Leave empty for no player."
          >
            {(control) => (
              <input
                {...control}
                name="releaseEmbedUrl"
                type="url"
                inputMode="url"
                spellCheck={false}
                defaultValue={settings.release.embedUrl ?? ""}
                placeholder="Paste a Spotify or Apple Music embed link"
              />
            )}
          </Field>
        </Section>

        <Section title="Hero">
          <Field
            label="Tagline (optional)"
            error={errors["hero.tagline"]}
            hint="A custom tagline is shown in every language."
          >
            {(control) => (
              <input
                {...control}
                name="heroTagline"
                defaultValue={settings.hero.tagline ?? ""}
                placeholder="Leave empty to use the translated default"
              />
            )}
          </Field>
        </Section>

        <Section title="Footer and contact">
          <Field label="Booking and press email" error={errors["footer.contactEmail"]}>
            {(control) => (
              <input
                {...control}
                name="contactEmail"
                type="email"
                inputMode="email"
                required
                defaultValue={settings.footer.contactEmail}
              />
            )}
          </Field>
          <Field label="Footer tagline (optional)" error={errors["footer.tagline"]}>
            {(control) => (
              <input
                {...control}
                name="footerTagline"
                defaultValue={settings.footer.tagline ?? ""}
                placeholder="Leave empty to use the translated default"
              />
            )}
          </Field>
        </Section>

        <Section
          title="Social links"
          description="Shown in the mobile menu, the footer and the home page. Leave a field empty to hide that link."
        >
          {SOCIAL_PLATFORMS.map((platform) => {
            const key = `social:${platform}`;
            return (
              <Field key={platform} label={platform} error={errors[key]}>
                {(control) => (
                  <input
                    {...control}
                    name={key}
                    type="url"
                    inputMode="url"
                    spellCheck={false}
                    defaultValue={
                      settings.socials.find((social) => social.label === platform)?.href ?? ""
                    }
                    placeholder="https://..."
                  />
                )}
              </Field>
            );
          })}
        </Section>
      </fieldset>
      {!readOnly ? (
        <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-4 border-2 border-text bg-bg p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
          <button
            type="submit"
            disabled={isPending}
            className="btn-zine-red min-w-[10rem] w-full sm:w-auto disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isPending ? "Saving..." : "Save settings"}
          </button>
        </div>
      ) : null}
    </form>
  );
}

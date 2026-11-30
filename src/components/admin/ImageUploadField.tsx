"use client";

import { useEffect, useId, useState } from "react";

import { ContentImage } from "@/components/ContentImage";
import { describedBy, FieldError } from "@/components/admin/FormControls";

type ImageUploadFieldProps = {
  currentImageUrl?: string | undefined;
  error?: string | undefined;
  label: string;
  onPreviewChange?: ((imageUrl: string | undefined) => void) | undefined;
  previewVariant?: "landscape" | "poster";
};

export function ImageUploadField({
  currentImageUrl,
  error,
  label,
  onPreviewChange,
  previewVariant = "landscape",
}: ImageUploadFieldProps) {
  const inputId = useId();
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [removeCurrent, setRemoveCurrent] = useState(false);
  const hasCurrent = Boolean(currentImageUrl);
  const isPoster = previewVariant === "poster";
  const previewFrameClassName = isPoster
    ? "mx-auto aspect-[2/3] w-full max-w-64 overflow-hidden border-2 border-border"
    : "overflow-hidden border-2 border-border";
  const previewImageClassName = isPoster
    ? "h-full w-full object-contain"
    : "h-48 w-full object-cover";
  const fallbackClassName = isPoster
    ? "flex h-full w-full items-center justify-center bg-surface"
    : "flex h-48 w-full items-center justify-center bg-surface";

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  return (
    <fieldset className="border-2 border-text p-4 sm:p-5">
      <legend className="px-1 text-xs font-semibold text-text-muted">{label}</legend>
      <label
        htmlFor={inputId}
        className="mt-3 flex min-h-32 cursor-pointer flex-col items-center justify-center border-2 border-dashed border-text bg-surface px-5 py-6 text-center transition-colors hover:border-highlight focus-within:outline-2 focus-within:outline-offset-[3px] focus-within:outline-[var(--focus)]"
      >
        <span className="text-sm font-semibold text-text">
          {fileName ?? (hasCurrent ? "Replace photo" : "Choose a photo")}
        </span>
        <input
          id={inputId}
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy(Boolean(error) && errorId, hintId)}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (previewUrl) URL.revokeObjectURL(previewUrl);
            if (!file) {
              setPreviewUrl(null);
              setFileName(null);
              onPreviewChange?.(removeCurrent ? undefined : currentImageUrl);
              return;
            }
            const nextPreviewUrl = URL.createObjectURL(file);
            setPreviewUrl(nextPreviewUrl);
            setFileName(file.name);
            setRemoveCurrent(false);
            onPreviewChange?.(nextPreviewUrl);
          }}
        />
      </label>

      <FieldError id={errorId} message={error} />
      <p id={hintId} className="mt-2 text-xs leading-5 text-text-muted">
        JPEG, PNG, or WebP · maximum 10 MB · optimized by Vercel
      </p>

      {previewUrl ? (
        <div className={`mt-4 ${previewFrameClassName}`}>
          {/* Browser-generated object URLs need a native image element. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="New upload preview" className={previewImageClassName} />
        </div>
      ) : hasCurrent && !removeCurrent ? (
        <div className={`mt-4 ${previewFrameClassName}`}>
          <ContentImage
            src={currentImageUrl}
            alt="Current image"
            className={previewImageClassName}
            fallbackClassName={fallbackClassName}
            fallbackLabel="Current image unavailable"
          />
        </div>
      ) : null}

      {hasCurrent && !previewUrl ? (
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-xs text-text-muted">
            {removeCurrent ? "Photo will be removed when saved." : "Current photo"}
          </p>
          <button
            type="button"
            className="min-h-11 min-w-11 border-2 border-text px-3 text-xs font-bold text-text hover:bg-text hover:text-bg"
            onClick={() =>
              setRemoveCurrent((current) => {
                const nextValue = !current;
                onPreviewChange?.(nextValue ? undefined : currentImageUrl);
                return nextValue;
              })
            }
          >
            {removeCurrent ? "Keep photo" : "Remove"}
          </button>
        </div>
      ) : null}
      {removeCurrent ? <input type="hidden" name="removeImage" value="true" /> : null}
    </fieldset>
  );
}

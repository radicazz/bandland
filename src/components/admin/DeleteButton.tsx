"use client";

import { useEffect, useId, useRef } from "react";
import { useFormStatus } from "react-dom";

type DeleteButtonProps = {
  /** Names the record, so repeated buttons and the dialog can be told apart. */
  itemName: string;
};

export function DeleteButton({ itemName }: DeleteButtonProps) {
  const { pending } = useFormStatus();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const messageId = useId();
  const wasPending = useRef(false);

  // A failed delete returns to the same list, so close the dialog to reveal the notice.
  useEffect(() => {
    if (wasPending.current && !pending) dialogRef.current?.close();
    wasPending.current = pending;
  }, [pending]);

  return (
    <>
      <button
        type="button"
        className="btn-zine w-full sm:w-auto"
        onClick={() => dialogRef.current?.showModal()}
        disabled={pending}
        aria-label={`Delete ${itemName}`}
      >
        Delete
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={messageId}
        className="m-auto w-[calc(100%-2rem)] max-w-md border-2 border-text bg-bg p-0 text-text backdrop:bg-text/70"
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current.close();
        }}
      >
        <div className="p-5 sm:p-6">
          <p className="kicker">Confirm</p>
          <h2 id={titleId} className="headline mt-4 text-2xl">
            Delete permanently?
          </h2>
          <p id={messageId} className="mt-3 break-words text-sm leading-6 text-text-muted">
            Delete {itemName}? This cannot be undone.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <button type="button" className="btn-zine" onClick={() => dialogRef.current?.close()}>
              Keep it
            </button>
            <button type="submit" className="btn-zine-red" disabled={pending}>
              {pending ? "Deleting…" : "Yes, delete"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

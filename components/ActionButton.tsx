"use client";

import { useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ActionState } from "@/lib/types";

export function ActionButton({
  action,
  label,
  pendingLabel = "Please wait...",
  variant = "solid",
  confirmText,
}: {
  action: () => Promise<ActionState>;
  label: string;
  pendingLabel?: string;
  variant?: "solid" | "outline" | "danger";
  confirmText?: string;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionState | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const router = useRouter();

  const cls = variant === "outline"
    ? "btn btn-outline btn-sm"
    : variant === "danger"
      ? "btn btn-danger btn-sm"
      : "btn btn-sm";

  function run() {
    if (pending) return;
    dialog.current?.close();
    setResult(null);

    start(async () => {
      try {
        const next = await action();
        setResult(next);
        router.refresh();
      } catch {
        setResult({
          ok: false,
          error: "The action could not be completed. Refresh to check its status before retrying.",
        });
      }
    });
  }

  return (
    <span className="inline-flex flex-col items-start">
      <button
        ref={trigger}
        type="button"
        className={cls}
        disabled={pending}
        aria-busy={pending}
        onClick={() => confirmText ? dialog.current?.showModal() : run()}
      >
        {pending ? pendingLabel : label}
      </button>

      {confirmText && (
        <dialog
          ref={dialog}
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          onClose={() => trigger.current?.focus()}
          className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-line bg-card p-6 text-ink shadow-xl backdrop:bg-black/40"
        >
          <h2 id={titleId} className="text-lg font-bold">{label}?</h2>
          <p id={descriptionId} className="mt-2 text-sm text-muted">
            {confirmText}
          </p>
          <span className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </button>
            <button
              type="button"
              className={cls}
              disabled={pending}
              onClick={run}
            >
              Confirm {label.toLowerCase()}
            </button>
          </span>
        </dialog>
      )}

      {result?.error && (
        <span className="field-error mt-1" role="alert">{result.error}</span>
      )}
      {result?.ok && result.message && (
        <span className="mt-1 text-sm text-brand" role="status">
          {result.message}
        </span>
      )}
    </span>
  );
}
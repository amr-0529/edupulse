"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { requestSessionAction } from "@/app/actions/sessions";
import { FieldError, FormMessage, SubmitButton } from "@/components/ui";
import { initialState, type ActionState } from "@/lib/types";
import { fieldErrorsFrom, sessionRequestSchema } from "@/lib/validation";
import { durationMins, formatSlt } from "@/lib/format";

export function BookingPanel({
  slots,
}: {
  slots: { id: string; starts_at: string; ends_at: string }[];
}) {
  const [selected, setSelected] = useState("");
  const [topic, setTopic] = useState("");
  const [server, action, pending] = useActionState(
    requestSessionAction,
    initialState
  );
  const [local, setLocal] = useState<ActionState | null>(null);
  const state = local ?? server;
  const available = slots.some(s => s.id === selected);

  if (server.ok) {
    return (
      <div className="mt-3 rounded-xl bg-soft p-4">
        <p className="font-semibold text-brand" role="status">
          {server.message}
        </p>
        <Link
          href="/student/sessions"
          className="mt-2 inline-block text-brand underline"
        >
          View request status in My sessions
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-3">
      <p className="text-sm text-muted">
        Select an available time. All times are Sri Lanka time.
      </p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {slots.map(s => (
          <button
            key={s.id}
            type="button"
            disabled={pending}
            aria-pressed={selected === s.id}
            onClick={() => {
              setSelected(s.id);
              setLocal({ ok: false });
            }}
            className={`rounded-xl border p-3 text-sm ${
              selected === s.id
                ? "border-brand bg-soft ring-1 ring-brand"
                : "border-line bg-card"
            }`}
          >
            <span className="block font-semibold text-brand">
              {formatSlt(s.starts_at)}
            </span>
            <span className="text-xs text-muted">
              {durationMins(s.starts_at, s.ends_at)} minutes
            </span>
          </button>
        ))}
      </div>

      {!slots.length && (
        <p className="mt-2 text-sm text-muted">No open slots right now.</p>
      )}

      <FormMessage state={state} />

      {selected && (
        <form
          action={action}
          noValidate
          className="mt-3"
          onSubmit={e => {
            const parsed = sessionRequestSchema.safeParse({
              slotId: selected,
              topic,
            });

            if (!available) {
              e.preventDefault();
              setLocal({
                ok: false,
                error: "This slot is no longer available. Choose another slot.",
              });
            } else if (!parsed.success) {
              e.preventDefault();
              setLocal({
                ok: false,
                fieldErrors: fieldErrorsFrom(parsed.error),
              });
            } else {
              setLocal(null);
            }
          }}
        >
          <input type="hidden" name="slotId" value={selected} />

          <label className="label" htmlFor="topic">
            What would you like to discuss?
          </label>
          <textarea
            id="topic"
            name="topic"
            rows={3}
            maxLength={500}
            className="input"
            value={topic}
            disabled={pending}
            onChange={e => {
              setTopic(e.target.value);
              setLocal({ ok: false });
            }}
            aria-invalid={!!state.fieldErrors?.topic}
            aria-describedby={
              state.fieldErrors?.topic ? "topic-error" : undefined
            }
          />
          <FieldError state={state} name="topic" />
          <FieldError state={state} name="slotId" />

          {!available && (
            <p className="field-error" role="alert">
              This slot is no longer available. Choose another slot.
            </p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            <SubmitButton pending="Requesting..." isPending={pending}>
              Request session
            </SubmitButton>
            <button
              type="button"
              className="btn btn-outline"
              disabled={pending}
              onClick={() => {
                setSelected("");
                setLocal({ ok: false });
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <Link
        href="/student/sessions"
        className="mt-3 inline-block text-sm text-brand underline"
      >
        My sessions and request status
      </Link>
    </div>
  );
}
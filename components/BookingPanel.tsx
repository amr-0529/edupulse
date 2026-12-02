"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { requestSessionAction } from "@/app/actions/sessions";
import { FieldError, FormMessage, SubmitButton } from "@/components/ui";
import { useAvailability } from "@/components/useAvailability";
import { slotLabel, type AvailabilitySlot } from "@/lib/availability";
import { initialState, type ActionState } from "@/lib/types";
import { fieldErrorsFrom, sessionRequestSchema } from "@/lib/validation";

export function BookingPanel({
  mentorId,
  slots: initialSlots,
}: {
  mentorId: string;
  slots: AvailabilitySlot[];
}) {
  const { slots, error, busy, reload } = useAvailability(
    mentorId,
    initialSlots
  );
  const [selected, setSelected] = useState("");
  const [topic, setTopic] = useState("");
  const [local, setLocal] = useState<ActionState | null>(null);
  const [server, action, pending] = useActionState(
    async (previous: ActionState, fd: FormData) => {
      let result: ActionState;
      try {
        result = await requestSessionAction(previous, fd);
      } catch {
        result = {
          ok: false,
          error:
            "Could not confirm your request. Check My sessions before retrying.",
        };
      }
      if (result.ok) {
        setSelected("");
        setTopic("");
      }
      await reload();
      return result;
    },
    initialState
  );
  const state = local ?? server;
  const available = slots.some(slot => slot.id === selected);

  return (
    <div className="mt-3">
      <p className="text-sm text-muted">
        Select an available time. All times are Sri Lanka time.
      </p>
      <button
        type="button"
        className="btn btn-outline btn-sm mt-2"
        disabled={busy || pending}
        onClick={() => void reload()}
      >
        {busy ? "Refreshing..." : "Refresh availability"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-danger">
          {error}
        </p>
      )}
      <div className="mt-3 grid gap-2">
        {slots.map(slot => (
          <button
            key={slot.id}
            type="button"
            disabled={pending}
            aria-pressed={selected === slot.id}
            onClick={() => {
              setSelected(slot.id);
              setLocal({ ok: false });
            }}
            className={`rounded-xl border p-3 text-left text-sm ${
              selected === slot.id
                ? "border-brand bg-soft ring-1 ring-brand"
                : "border-line bg-card"
            }`}
          >
            {slotLabel(slot)}
          </button>
        ))}
      </div>
      {!slots.length && (
        <p className="mt-2 text-sm text-muted">
          No open slots right now.
        </p>
      )}
      <FormMessage state={state} />
      {selected && (
        <form
          action={action}
          noValidate
          className="mt-3"
          onSubmit={event => {
            const parsed = sessionRequestSchema.safeParse({
              slotId: selected,
              topic,
            });
            if (!available) {
              event.preventDefault();
              setLocal({
                ok: false,
                error:
                  "This slot is no longer available. Choose another slot.",
              });
            } else if (!parsed.success) {
              event.preventDefault();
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
              This time is no longer available. Your note is preserved;
              choose another slot.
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

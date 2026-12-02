"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";
import {
  addSlotAction,
  editSlotAction,
  removeSlotAction,
} from "@/app/actions/availability";
import { ActionButton } from "@/components/ActionButton";
import { FormMessage, SubmitButton } from "@/components/ui";
import { useAvailability } from "@/components/useAvailability";
import {
  slotLabel,
  weeklySlots,
  type AvailabilitySlot,
} from "@/lib/availability";
import { sltInputParts } from "@/lib/format";
import { initialState, type ActionState } from "@/lib/types";

function TimePicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [hour, minute] = value.split(":");

  const hour12 = String(Number(hour) % 12 || 12).padStart(2, "0");
  const period = Number(hour) >= 12 ? "PM" : "AM";

  function change(
    nextHour: string,
    nextMinute: string,
    nextPeriod: string
  ) {
    const hour24 =
      (Number(nextHour) % 12) + (nextPeriod === "PM" ? 12 : 0);

    onChange(
      `${String(hour24).padStart(2, "0")}:${nextMinute}`
    );
  }

  return (
    <div
      className="min-w-0"
      role="group"
      aria-labelledby={`${id}-label`}
    >
      <span
        id={`${id}-label`}
        className="mb-1 block text-sm font-semibold"
      >
        {label}
      </span>

      <div className="grid grid-cols-3 gap-2">
        <select
          className="input h-12 min-w-0 px-2"
          aria-label={`${label} hour`}
          value={hour12}
          onChange={e => change(e.target.value, minute, period)}
        >
          {Array.from({ length: 12 }, (_, i) =>
            String(i + 1).padStart(2, "0")
          ).map(v => (
            <option key={v}>{v}</option>
          ))}
        </select>

        <select
          className="input h-12 min-w-0 px-2"
          aria-label={`${label} minute`}
          value={minute}
          onChange={e => change(hour12, e.target.value, period)}
        >
          {Array.from({ length: 60 }, (_, i) =>
            String(i).padStart(2, "0")
          ).map(v => (
            <option key={v}>{v}</option>
          ))}
        </select>

        <select
          className="input h-12 min-w-0 px-2"
          aria-label={`${label} AM or PM`}
          value={period}
          onChange={e => change(hour12, minute, e.target.value)}
        >
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </select>
      </div>
    </div>
  );
}

function SlotForm({
  slot,
  saved,
}: {
  slot?: AvailabilitySlot;
  saved: () => Promise<void>;
}) {
  const id = useId();

  const [date, setDate] = useState(
    slot ? sltInputParts(slot.starts_at).date : ""
  );

  const [start, setStart] = useState(
    slot ? sltInputParts(slot.starts_at).start : "09:00"
  );

  const [end, setEnd] = useState(
    slot ? sltInputParts(slot.ends_at).start : "09:30"
  );

  const [weeks, setWeeks] = useState("1");
  const [local, setLocal] = useState<ActionState | null>(null);

  const [server, action, pending] = useActionState(
    async (previous: ActionState, fd: FormData) => {
      let result: ActionState;

      try {
        result = slot
          ? await editSlotAction(slot.id, previous, fd)
          : await addSlotAction(previous, fd);
      } catch {
        result = {
          ok: false,
          error:
            "Could not confirm the change. Refresh availability before retrying.",
        };
      }

      await saved();
      return result;
    },
    initialState
  );

  const minutes =
    (Date.parse(`2000-01-01T${end}:00Z`) -
      Date.parse(`2000-01-01T${start}:00Z`)) /
    60000;

  return (
    <form
      action={action}
      noValidate
      onChange={() => setLocal({ ok: false })}
      onSubmit={event => {
        try {
          weeklySlots(date, start, end, Number(weeks));
          setLocal(null);
        } catch (error) {
          event.preventDefault();
          setLocal({
            ok: false,
            error: (error as Error).message,
          });
        }
      }}
    >
      <fieldset disabled={pending}>
        <legend className="text-lg font-bold">
          {slot ? "Edit this occurrence" : "Publish availability"}
        </legend>

        <p className="mt-1 text-sm text-muted">
          All dates and times use Sri Lanka time (UTC+05:30).
        </p>

        <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
          <div className="min-w-0">
            <label
              className="mb-1 block text-sm font-semibold"
              htmlFor={`${id}-date`}
            >
              Date
            </label>

            <input
              id={`${id}-date`}
              className="input h-12 min-w-0"
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
            />
          </div>

          <TimePicker
            label="Start"
            value={start}
            onChange={setStart}
          />

          <TimePicker
            label="End"
            value={end}
            onChange={setEnd}
          />
        </div>

        {!slot && (
          <>
            <label className="label" htmlFor={`${id}-weeks`}>
              Repeat
            </label>

            <select
              id={`${id}-weeks`}
              className="input max-w-xs min-h-11"
              value={weeks}
              onChange={e => setWeeks(e.target.value)}
            >
              <option value="1">Does not repeat</option>

              {[2, 4, 8, 12].map(n => (
                <option key={n} value={n}>
                  Weekly — {n} occurrences total
                </option>
              ))}
            </select>

            <p className="mt-1 text-xs text-muted">
              Includes the selected date. Each week is booked and
              edited separately; no automatic renewal.
            </p>
          </>
        )}
      </fieldset>

      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="start" value={start} />
      <input type="hidden" name="end" value={end} />
      <input type="hidden" name="weeks" value={weeks} />

      <p className="mt-3 text-sm text-muted">
        {minutes > 0
          ? `Duration: ${minutes} minutes. `
          : "Choose an end time after the start. "}
        Allowed duration: 15–120 minutes. Slots must not overlap.
      </p>

      <FormMessage state={local ?? server} />

      <SubmitButton
        className="mt-3"
        isPending={pending}
        pending="Saving..."
      >
        {slot
          ? "Save changes"
          : Number(weeks) > 1
            ? `Publish ${weeks} slots`
            : "Publish slot"}
      </SubmitButton>
    </form>
  );
}

export function AvailabilityManager({
  mentorId,
  initialSlots,
}: {
  mentorId: string;
  initialSlots: AvailabilitySlot[];
}) {
  const { slots, error, busy, reload, now } = useAvailability(
    mentorId,
    initialSlots,
    true
  );

  const [editing, setEditing] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      <div className="card">
        <SlotForm saved={reload} />
      </div>

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Upcoming slots</h2>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={busy}
            onClick={() => void reload()}
          >
            {busy ? "Refreshing..." : "Refresh slots"}
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-danger">
            {error}
          </p>
        )}

        {!slots.length && (
          <p className="mt-3 text-muted">
            No upcoming slots. Publish your first available time above.
          </p>
        )}

        <ul className="mt-3 divide-y divide-line">
          {slots.map(slot => {
            const editable =
              slot.status === "open" &&
              Date.parse(slot.starts_at) > now;

            return (
              <li key={slot.id} className="py-4">
                <p className="font-semibold">{slotLabel(slot)}</p>

                <p className="mt-1 text-sm text-muted">
                  {slot.status === "booked"
                    ? "Reserved — a request is pending or accepted."
                    : editable
                      ? "Open for booking"
                      : "Already started"}
                </p>

                {editable ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      aria-expanded={editing === slot.id}
                      onClick={() =>
                        setEditing(
                          editing === slot.id ? null : slot.id
                        )
                      }
                    >
                      {editing === slot.id ? "Close editor" : "Edit"}
                    </button>

                    <ActionButton
                      label="Remove"
                      variant="outline"
                      confirmText="Remove only this occurrence? Other dates stay available."
                      action={async () => {
                        const result = await removeSlotAction(slot.id);
                        await reload();
                        return result;
                      }}
                    />
                  </div>
                ) : (
                  slot.status === "booked" && (
                    <Link
                      className="mt-2 inline-block text-brand underline"
                      href="/mentor/sessions"
                    >
                      Manage session
                    </Link>
                  )
                )}

                {editable && editing === slot.id && (
                  <div className="mt-4 rounded-xl border border-line p-4">
                    <SlotForm
                      key={slot.id}
                      slot={slot}
                      saved={reload}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
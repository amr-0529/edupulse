import ui from "@/components/Operations.module.css";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { ActionButton } from "@/components/ActionButton";
import { MeetingLinkForm } from "@/components/session-ui";
import { SessionRefresh } from "@/components/SessionRefresh";
import {
  cancelSessionAction,
  completeSessionAction,
  respondSessionAction,
} from "@/app/actions/sessions";
import {
  durationMins,
  formatDate,
  formatSlt,
  safeHttpsLink,
} from "@/lib/format";
import type {
  FeedbackRow,
  SessionRow,
  SessionStatus,
} from "@/lib/types";

const TONE: Record<SessionStatus, string> = {
  pending: "text-warn",
  accepted: "text-brand",
  declined: "text-danger",
  cancelled: "text-muted",
  completed: "text-brand",
};

function Details({
  session: s,
  name,
}: {
  session: SessionRow;
  name: string;
}) {
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link
            href={`/profile/${s.student_id}`}
            className="font-semibold hover:underline"
          >
            {name}
          </Link>
          <p className="text-sm text-muted">
            {formatSlt(s.starts_at)} ·{" "}
            {durationMins(s.starts_at, s.ends_at)} min
          </p>
        </div>

        <span
          className={`rounded-full bg-soft px-2.5 py-0.5 text-xs font-semibold ${TONE[s.status]}`}
        >
          {s.status}
        </span>
      </div>

      <p className="mt-2 whitespace-pre-wrap text-sm">
        <span className="text-muted">Topic: </span>
        {s.topic_note}
      </p>
    </>
  );
}

export default async function MentorSessions() {
  const me = await requireRole("mentor");
  const supabase = await createClient();

  const [result, reviews] = await Promise.all([
    supabase
      .from("sessions")
      .select(
        "id, slot_id, student_id, mentor_id, starts_at, ends_at, topic_note, status, meeting_link, created_at"
      )
      .eq("mentor_id", me.id)
      .order("starts_at", { ascending: true }),

    supabase
      .from("feedback")
      .select("*")
      .eq("mentor_id", me.id)
      .order("created_at", { ascending: false }),
  ]);

  const sessions = (result.data ?? []) as SessionRow[];
  const feedback = (reviews.data ?? []) as FeedbackRow[];
  const ids = [
    ...new Set([...sessions, ...feedback].map((row) => row.student_id)),
  ];

  const names = new Map<string, string>();

  if (ids.length) {
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", ids);

    (data ?? []).forEach((p) => names.set(p.id, p.full_name));
  }

  const now = new Date().getTime();

  const pending = sessions.filter(
    (s) => s.status === "pending" && Date.parse(s.starts_at) > now
  );

  const upcoming = sessions.filter(
    (s) => s.status === "accepted" && Date.parse(s.ends_at) > now
  );

  const finished = sessions.filter(
    (s) => s.status === "accepted" && Date.parse(s.ends_at) <= now
  );

  const shown = new Set(
    [...pending, ...upcoming, ...finished].map((s) => s.id)
  );

  const history = sessions
    .filter((s) => !shown.has(s.id))
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at));

  const average = feedback.length
    ? feedback.reduce((sum, f) => sum + f.rating, 0) / feedback.length
    : null;

  const who = (id: string) => names.get(id) ?? "Student";

  return (
    <div className={ui.page}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Sessions</h1>
        <SessionRefresh />
      </div>

      {result.error ? (
        <p className="field-error mt-3" role="alert">
          Sessions could not be loaded. Refresh to retry.
        </p>
      ) : (
        <>
          <h2 className="mt-6 text-xl font-bold">Pending requests</h2>

          <div className={ui.list}>
            {!pending.length && (
              <div className="card text-center font-semibold">
                No pending session requests
              </div>
            )}

            {pending.map((s) => (
              <div key={s.id} className="card">
                <Details session={s} name={who(s.student_id)} />

                <div className="mt-3 flex flex-wrap gap-2">
                  <ActionButton
                    label="Accept"
                    pendingLabel="Accepting..."
                    action={respondSessionAction.bind(null, s.id, true)}
                  />
                  <ActionButton
                    variant="outline"
                    label="Decline"
                    pendingLabel="Declining..."
                    confirmText="Decline this session request? The slot reopens."
                    action={respondSessionAction.bind(null, s.id, false)}
                  />
                </div>
              </div>
            ))}
          </div>

          <h2 className="mt-8 text-xl font-bold">Upcoming sessions</h2>

          <div className={ui.list}>
            {!upcoming.length && (
              <div className="card text-center font-semibold">
                No upcoming sessions
              </div>
            )}

            {upcoming.map((s) => {
              const link = safeHttpsLink(s.meeting_link);
              const started = Date.parse(s.starts_at) <= now;

              return (
                <div key={s.id} className="card">
                  <Details session={s} name={who(s.student_id)} />

                  {started && (
                    <p className="mt-2 text-sm text-brand">
                      In progress. Completion becomes available after the end
                      time.
                    </p>
                  )}

                  {link && (
                    <p className="mt-2 text-sm">
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-brand underline"
                      >
                        Open meeting link ↗
                      </a>
                    </p>
                  )}

                  <MeetingLinkForm
                    sessionId={s.id}
                    current={s.meeting_link}
                  />

                  {!started && (
                    <div className="mt-3">
                      <ActionButton
                        variant="outline"
                        label="Cancel session"
                        pendingLabel="Cancelling..."
                        confirmText="Cancel this session? The slot reopens."
                        action={cancelSessionAction.bind(null, s.id)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {!!finished.length && (
            <>
              <h2 className="mt-8 text-xl font-bold">Mark as completed</h2>
              <p className="text-sm text-muted">
                These sessions have ended. Mark them completed so students can
                leave feedback.
              </p>

              <div className={ui.list}>
                {finished.map((s) => (
                  <div key={s.id} className="card">
                    <Details session={s} name={who(s.student_id)} />

                    <div className="mt-3">
                      <ActionButton
                        label="Mark completed"
                        pendingLabel="Saving..."
                        action={completeSessionAction.bind(null, s.id)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          <h2 className="mt-8 text-xl font-bold">Past and closed</h2>

          <div className={ui.list}>
            {!history.length && (
              <div className="card text-center font-semibold">
                No past sessions yet
              </div>
            )}

            {history.map((s) => (
              <div key={s.id} className="card">
                <Details session={s} name={who(s.student_id)} />
              </div>
            ))}
          </div>
        </>
      )}

      <h2 className="mt-8 text-xl font-bold">Feedback received</h2>

      {reviews.error ? (
        <p className="field-error mt-2" role="alert">
          Feedback could not be loaded. Refresh to retry.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm">
            {average === null
              ? "No reviews yet"
              : `★ ${average.toFixed(1)} (${feedback.length})`}
          </p>

          <div className={ui.list}>
            {!feedback.length && (
              <div className="card text-center">
                <p className="font-semibold">No feedback yet</p>
                <p className="mt-2 text-sm text-muted">
                  Students can rate a session after you mark it completed.
                </p>
              </div>
            )}

            {feedback.map((f) => (
              <div key={f.id} className="card py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={`/profile/${f.student_id}`}
                    className="text-sm font-semibold hover:underline"
                  >
                    {who(f.student_id)}
                  </Link>

                  <span className="text-xs text-muted">
                    {formatDate(f.created_at)}
                  </span>
                </div>

                <div
                  className="text-warn"
                  aria-label={`${f.rating} out of 5 stars`}
                >
                  {"★".repeat(f.rating)}
                  <span className="text-line">
                    {"★".repeat(5 - f.rating)}
                  </span>
                </div>

                {f.comment && (
                  <p className="mt-1 whitespace-pre-wrap text-sm">
                    {f.comment}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { getCachedUnreadCount } from "@/lib/queries";
import { Badge, Rating } from "@/components/Shell";
import { durationMins, formatSlt } from "@/lib/format";
import s from "@/components/Dashboard.module.css";
import ui from "@/components/AccountPages.module.css";
import { UiIcon } from "@/components/UiIcon";

export default async function MentorDashboard() {
  const me = await requireRole("mentor");
  const supabase = await createClient();

  const [
    { data: mp },
    { data: conns },
    { count: openSlots },
    unread,
    { data: sess },
    { data: fb },
  ] = await Promise.all([
    supabase
      .from("mentor_profiles")
      .select("*")
      .eq("id", me.id)
      .single(),

    supabase
      .from("connections")
      .select("status")
      .eq("mentor_id", me.id),

    supabase
      .from("availability_slots")
      .select("id", { count: "exact", head: true })
      .eq("mentor_id", me.id)
      .eq("status", "open")
      .gt("ends_at", new Date().toISOString()),

    getCachedUnreadCount(me.id),

    supabase
      .from("sessions")
      .select("id, student_id, status, starts_at, ends_at")
      .eq("mentor_id", me.id)
      .in("status", ["pending", "accepted"])
      .gt("ends_at", new Date().toISOString())
      .order("starts_at"),

    supabase
      .from("feedback")
      .select("rating")
      .eq("mentor_id", me.id),
  ]);

  const isProfileIncomplete =
    !mp?.headline?.trim() ||
    !(mp?.category_id || mp?.custom_category) ||
    (mp?.skills?.length ?? 0) === 0 ||
    !mp?.bio?.trim() ||
    !mp?.linkedin_url?.trim();

  if (isProfileIncomplete) {
    redirect("/mentor/profile?incomplete=true");
  }

  const pending = (conns ?? []).filter(c => c.status === "pending").length;
  const status = mp?.approval_status ?? "pending";
  const ratings = (fb ?? []).map(f => f.rating);

  const avg = ratings.length
    ? Math.round(
        (ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10
      ) / 10
    : null;

  const pendingSessions = (sess ?? []).filter(
    x => x.status === "pending"
  ).length;

  const upcomingSessions = (sess ?? []).filter(
    x => x.status === "accepted"
  ).length;

  return (
    <div className={ui.dashboard}>
      <div className={s.heading}>
        <div>
          <p className={s.eyebrow}>Mentor dashboard</p>
          <h1>Welcome, {me.full_name.split(" ")[0]}</h1>
          <p className={s.subtitle}>
            Manage your availability, respond to students and prepare for your
            sessions.
          </p>
        </div>

        <Link href="/mentor/availability" className="btn">
          Manage availability
        </Link>
      </div>

      {status === "pending" && (
        <section className={`card ${s.notice}`}>
          <h2 className="text-warn">Awaiting administrator approval</h2>
          <p className={s.subtitle}>
            Your profile is under review. You will appear in student searches
            after approval, while accepting students.
          </p>
        </section>
      )}

      {status === "rejected" && (
        <section className={`card ${s.notice}`}>
          <h2 className="text-danger">Application not approved</h2>
          <p className={s.subtitle}>
            Contact the EduPulse administrators for details or update your
            professional profile.
          </p>
          <Link href="/mentor/profile" className={s.statLink}>
            Edit profile
          </Link>
        </section>
      )}

      <div className={s.stats}>
        <div className="card">
          <p className={`${s.statLabel} ${ui.metricLabel}`}>
            <UiIcon name="calendar" />
            Open slots
          </p>
          <p className={s.statValue}>{openSlots ?? 0}</p>
          <Link href="/mentor/availability" className={s.statLink}>
            Manage slots
          </Link>
        </div>

        <div className="card">
          <p className={`${s.statLabel} ${ui.metricLabel}`}>
            <UiIcon name="users" />
            Pending connection requests
          </p>
          <p className={s.statValue}>{pending}</p>
          <Link href="/mentor/requests" className={s.statLink}>
            Review requests
          </Link>
        </div>

        <div className="card">
          <p className={`${s.statLabel} ${ui.metricLabel}`}>
            <UiIcon name="calendar" />
            Upcoming and pending sessions
          </p>
          <p className={s.statValue}>
            {upcomingSessions + pendingSessions}
          </p>
          <Link href="/mentor/sessions" className={s.statLink}>
            Manage sessions
          </Link>
        </div>

        <div className="card">
          <p className={`${s.statLabel} ${ui.metricLabel}`}>
            <UiIcon name="shield" />
            Your rating
          </p>
          <div className={s.statValue}>
            <Rating avg={avg} count={ratings.length} />
          </div>
          <p className={s.statDetail}>
            Student feedback from completed sessions.
          </p>
        </div>

        <div className="card">
          <p className={`${s.statLabel} ${ui.metricLabel}`}>
            <UiIcon name="message" />
            Unread messages
          </p>
          <p className={s.statValue}>{unread}</p>
          <Link href="/mentor/messages" className={s.statLink}>
            Open messages
          </Link>
        </div>
      </div>

      {!mp?.accepting_students && (
        <section className={`card ${s.notice}`}>
          <h2 className="text-warn">Not accepting students</h2>
          <p className={s.subtitle}>
            Your profile is currently hidden from discovery.
          </p>
          <Link href="/mentor/profile" className={s.statLink}>
            Update your profile
          </Link>
        </section>
      )}

      <div className={status !== "approved" ? s.twoColumns : undefined}>
        {status !== "approved" && (
          <section className="card">
            <div className={s.review}>
              <h2 className={s.sectionTitle}>Profile completeness</h2>
              <Badge tone={isProfileIncomplete ? "warn" : "ok"}>
                {5 - [
                  !mp?.headline?.trim(),
                  !(mp?.category_id || mp?.custom_category),
                  (mp?.skills?.length ?? 0) === 0,
                  !mp?.bio?.trim(),
                  !mp?.linkedin_url?.trim(),
                ].filter(Boolean).length}/5
              </Badge>
            </div>

            <ul className={s.checklist}>
              <li
                className={
                  mp?.headline?.trim() ? "text-brand" : "text-muted"
                }
              >
                {mp?.headline?.trim() ? "✓" : "○"} Headline added
              </li>

              <li
                className={
                  mp?.category_id || mp?.custom_category
                    ? "text-brand"
                    : "text-muted"
                }
              >
                {mp?.category_id || mp?.custom_category ? "✓" : "○"}{" "}
                Mentoring field chosen
              </li>

              <li
                className={
                  (mp?.skills?.length ?? 0) > 0
                    ? "text-brand"
                    : "text-muted"
                }
              >
                {(mp?.skills?.length ?? 0) > 0 ? "✓" : "○"} At least one skill
              </li>

              <li
                className={mp?.bio?.trim() ? "text-brand" : "text-muted"}
              >
                {mp?.bio?.trim() ? "✓" : "○"} Bio written
              </li>

              <li
                className={
                  mp?.linkedin_url?.trim() ? "text-brand" : "text-muted"
                }
              >
                {mp?.linkedin_url?.trim() ? "✓" : "○"} LinkedIn profile added
              </li>
            </ul>

            <Link href="/mentor/profile" className="btn btn-outline">
              Edit profile
            </Link>
          </section>
        )}

        <section className="card">
          <h2 className={s.sectionTitle}>Upcoming schedule</h2>

          {(sess ?? []).filter(x => x.status === "accepted").length === 0 ? (
            <p className={s.subtitle}>
              No confirmed sessions yet. Review incoming requests or publish
              your availability.
            </p>
          ) : (
            <ul className={s.schedule}>
              {(sess ?? [])
                .filter(x => x.status === "accepted")
                .map(x => (
                  <li key={x.id}>
                    <div>
                      <p className="font-semibold">
                        {formatSlt(x.starts_at)}
                      </p>
                      <p className={s.statDetail}>
                        Ends {formatSlt(x.ends_at)} ·{" "}
                        {durationMins(x.starts_at, x.ends_at)} minutes
                      </p>
                    </div>
                    <Badge tone="ok">Accepted</Badge>
                  </li>
                ))}
            </ul>
          )}

          <Link href="/mentor/sessions" className={s.statLink}>
            Manage sessions
          </Link>
        </section>
      </div>
    </div>
  );
}
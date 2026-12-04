import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import s from "@/components/Dashboard.module.css";
import ui from "@/components/AccountPages.module.css";
import { UiIcon } from "@/components/UiIcon";

export default async function StudentDashboard() {
  const me = await requireRole("student");
  const supabase = await createClient();

  const [{ data: conns }, { count: unread }] = await Promise.all([
    supabase.from("connections").select("id, status").eq("student_id", me.id),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .is("read_at", null)
      .neq("sender_id", me.id),
  ]);

  const pending = (conns ?? []).filter(c => c.status === "pending").length;
  const accepted = (conns ?? []).filter(c => c.status === "accepted").length;

  return (
    <div className={ui.dashboard}>
      <div className={s.heading}>
        <div>
          <p className={s.eyebrow}>Student dashboard</p>
          <h1>Welcome back, {me.full_name.split(" ")[0]}</h1>
          <p className={s.subtitle}>
            Your connections, conversations and next steps in one place.
          </p>
        </div>
      </div>

      <div className={s.stats}>
        <div className="card">
          <p className={`${s.statLabel} ${ui.metricLabel}`}>
            <UiIcon name="users" />
            Connected mentors
          </p>
          <p className={s.statValue}>{accepted}</p>
          <Link href="/student/connections" className={s.statLink}>
            View connections
          </Link>
        </div>

        <div className="card">
          <p className={`${s.statLabel} ${ui.metricLabel}`}>
            <UiIcon name="profile" />
            Pending connection requests
          </p>
          <p className={s.statValue}>{pending}</p>
          <Link href="/student/connections" className={s.statLink}>
            Check requests
          </Link>
        </div>

        <div className="card">
          <p className={`${s.statLabel} ${ui.metricLabel}`}>
            <UiIcon name="message" />
            Unread messages
          </p>
          <p className={s.statValue}>{unread ?? 0}</p>
          <Link href="/student/messages" className={s.statLink}>
            Open messages
          </Link>
        </div>
      </div>

      <div className={ui.split}>
        <section className={s.feature}>
          <h2>Find your next mentor</h2>
          <p>
            Explore approved mentor profiles by keyword, field and experience.
            Choose someone whose background fits your goals.
          </p>
          <Link href="/student/discover" className="btn">
            Browse mentors
          </Link>
        </section>

        <div className={ui.side}>
          <section className="card">
            <h2 className={s.sectionTitle}>Keep your goals up to date</h2>
            <p className={s.subtitle}>
              Your profile helps mentors understand your interests and the
              guidance you are looking for.
            </p>
            <Link href="/student/profile" className={s.statLink}>
              Edit your profile
            </Link>
          </section>

          <section className="card">
            <h2 className={s.sectionTitle}>
              Prepare for your next conversation
            </h2>
            <p className={s.subtitle}>
              Check your session requests, confirmed times and meeting links.
            </p>
            <Link href="/student/sessions" className={s.statLink}>
              View sessions
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
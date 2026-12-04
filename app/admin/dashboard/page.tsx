import s from "@/components/Dashboard.module.css";
import ui from "@/components/AccountPages.module.css";
import { UiIcon } from "@/components/UiIcon";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";

type Filter = {
  column: string;
  value: string | boolean;
};

async function count(table: string, filter?: Filter) {
  const supabase = await createClient();
  let q = supabase.from(table).select("id", {
    count: "exact",
    head: true,
  });

  if (filter) q = q.eq(filter.column, filter.value);

  const { count: c } = await q;
  return c ?? 0;
}

function StatCard({
  title,
  value,
  subtitle,
}: {
  title: string;
  value: number;
  subtitle: string;
}) {
  return (
    <div className="card">
      <p className={s.statLabel}>{title}</p>
      <p className={s.statValue}>{value}</p>
      <p className={s.statDetail}>{subtitle}</p>
    </div>
  );
}

export default async function AdminDashboard() {
  await requireRole("admin");

  const [
    students,
    mentors,
    admins,
    inactive,
    pendingMentors,
    pendingConn,
    acceptedConn,
    openReports,
    sPending,
    sCompleted,
  ] = await Promise.all([
    count("profiles", { column: "role", value: "student" }),
    count("profiles", { column: "role", value: "mentor" }),
    count("profiles", { column: "role", value: "admin" }),
    count("profiles", { column: "is_active", value: false }),
    count("mentor_profiles", {
      column: "approval_status",
      value: "pending",
    }),
    count("connections", { column: "status", value: "pending" }),
    count("connections", { column: "status", value: "accepted" }),
    count("reports", { column: "status", value: "open" }),
    count("sessions", { column: "status", value: "pending" }),
    count("sessions", { column: "status", value: "completed" }),
  ]);

  return (
    <div className={ui.dashboard}>
      <div className={s.heading}>
        <div>
          <p className={s.eyebrow}>Administration</p>
          <h1>Platform overview</h1>
          <p className={s.subtitle}>
            Review mentor applications, manage accounts and moderate reports.
          </p>
        </div>

        <Link href="/admin/users" className="btn btn-outline">
          Manage users
        </Link>
      </div>

      <section className={s.section}>
        <h2 className={s.sectionTitle}>Review queue</h2>

        <div className={s.twoColumns}>
          <div className={`card ${s.review}`}>
            <div>
              <h3 className={ui.metricLabel}>
                <UiIcon name="shield" />
                Mentor approvals
              </h3>
              <p className={s.subtitle}>
                Applications awaiting administrator review.
              </p>
            </div>

            <div className={s.reviewActions}>
              <strong>{pendingMentors}</strong>
              <Link href="/admin/approvals" className="btn">
                Review mentors
              </Link>
            </div>
          </div>

          <div className={`card ${s.review}`}>
            <div>
              <h3 className={ui.metricLabel}>
                <UiIcon name="report" />
                Open reports
              </h3>
              <p className={s.subtitle}>
                User reports waiting for moderation.
              </p>
            </div>

            <div className={s.reviewActions}>
              <strong>{openReports}</strong>
              <Link href="/admin/reports" className="btn">
                Review reports
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className={s.section}>
        <h2 className={s.sectionTitle}>Community overview</h2>

        <div className={s.stats}>
          <StatCard
            title="Total students"
            value={students}
            subtitle="Registered student accounts"
          />
          <StatCard
            title="Total mentors"
            value={mentors}
            subtitle="All registered mentor accounts"
          />
          <StatCard
            title="Administrators"
            value={admins}
            subtitle="Registered administrator accounts"
          />
          <StatCard
            title="Connections"
            value={acceptedConn}
            subtitle="Accepted connections"
          />
          <StatCard
            title="Deactivated accounts"
            value={inactive}
            subtitle="Accounts with access restricted"
          />
        </div>
      </section>

      <section>
        <h2 className={s.sectionTitle}>Connections and sessions</h2>

        <div className={s.stats}>
          <StatCard
            title="Pending connections"
            value={pendingConn}
            subtitle="Awaiting mentor response"
          />
          <StatCard
            title="Pending sessions"
            value={sPending}
            subtitle="Awaiting mentor response"
          />
          <StatCard
            title="Completed sessions"
            value={sCompleted}
            subtitle="All-time completed sessions"
          />
        </div>
      </section>
    </div>
  );
}
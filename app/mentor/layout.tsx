import Link from "next/link";
import { signOutAction } from "@/app/actions/auth";
import { NavLink } from "@/components/NavLink";
import { ThemeToggle } from "@/components/ThemeToggle";
import { RealtimeBadge } from "@/components/RealtimeBadge";
import {
  SessionNotifications,
  SessionBadge,
  SessionNotice,
} from "@/components/SessionNotifications";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getUnreadCount } from "@/lib/queries";

const NAV = [
  ["/mentor/dashboard", "Dashboard"],
  ["/mentor/requests", "Requests"],
  ["/mentor/availability", "Availability"],
  ["/mentor/messages", "Messages"],
  ["/mentor/sessions", "Sessions"],
  ["/mentor/profile", "Profile"],
];

const CONTAINER =
  "mx-auto w-full max-w-5xl px-5 md:max-w-6xl md:px-8 lg:max-w-7xl lg:px-10";

export default async function MentorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireRole("mentor");
  const db = await createClient();
  const [unread, requests] = await Promise.all([
    getUnreadCount(db, profile.id),
    db
      .from("sessions")
      .select("id", { count: "exact", head: true })
      .eq("mentor_id", profile.id)
      .eq("status", "pending")
      .gt("starts_at", new Date().toISOString()),
  ]);

  return (
    <SessionNotifications
      mentorId={profile.id}
      initialCount={requests.error ? null : requests.count ?? 0}
    >
      <header className="sticky top-0 z-10 border-b border-line bg-card/95 backdrop-blur">
        <div
          className={`${CONTAINER} flex flex-wrap items-center justify-between gap-3 py-3 md:py-4`}
        >
          <div className="flex items-center gap-2">
            <Link
              href="/mentor/dashboard"
              className="text-xl font-extrabold text-brand md:text-2xl"
            >
              EduPulse
            </Link>
            <span className="rounded-full bg-soft px-2.5 py-0.5 text-xs font-semibold text-brand">
              mentor
            </span>
          </div>
          <nav
            aria-label="Main"
            className="order-3 flex w-full flex-wrap items-center gap-1 md:order-none md:w-auto"
          >
            {NAV.map(([href, label]) => (
              <NavLink key={href} href={href}>
                {label}
                {label === "Messages" && (
                  <RealtimeBadge meId={profile.id} unread={unread} />
                )}
                {label === "Sessions" && <SessionBadge />}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted sm:inline">
              {profile.full_name}
            </span>
            <ThemeToggle />
            <form action={signOutAction}>
              <button
                className="btn btn-outline btn-sm"
                type="submit"
              >
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className={`${CONTAINER} py-6 md:py-8 lg:py-10`}>
        <SessionNotice />
        {children}
      </main>
    </SessionNotifications>
  );
}

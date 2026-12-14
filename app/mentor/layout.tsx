import { Shell } from "@/components/Shell";
import { SessionNotifications, SessionNotice } from "@/components/SessionNotifications";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getCachedUnreadCount } from "@/lib/queries";

export default async function MentorLayout({ children }: {
  children: React.ReactNode;
}) {
  const profile = await requireRole("mentor");
  const db = await createClient();

  const [unread, requests] = await Promise.all([
    getCachedUnreadCount(profile.id),
    db.from("sessions")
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
      <Shell
        role="mentor"
        name={profile.full_name}
        meId={profile.id}
        unread={unread}
      >
        <SessionNotice />
        {children}
      </Shell>
    </SessionNotifications>
  );
}
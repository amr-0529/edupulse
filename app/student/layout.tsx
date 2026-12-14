import { Shell } from "@/components/Shell";
import { requireRole } from "@/lib/auth";
import { getCachedUnreadCount } from "@/lib/queries";

export default async function StudentLayout({ children }: {
  children: React.ReactNode;
}) {
  const profile = await requireRole("student");
  const unread = await getCachedUnreadCount(profile.id);

  return (
    <Shell
      role="student"
      name={profile.full_name}
      meId={profile.id}
      unread={unread}
    >
      {children}
    </Shell>
  );
}
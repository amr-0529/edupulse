import ui from "@/components/Operations.module.css";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AvailabilityManager } from "@/components/AvailabilityManager";

export default async function AvailabilityPage() {
  const mentor = await requireRole("mentor");
  const db = await createClient();

  const { data, error } = await db
    .from("availability_slots")
    .select("id,starts_at,ends_at,status")
    .eq("mentor_id", mentor.id)
    .neq("status", "removed")
    .gt("ends_at", new Date().toISOString())
    .order("starts_at");

  if (error) {
    throw new Error("Availability could not be loaded. Please retry.");
  }

  return (
    <div className={`${ui.page} ${ui.availability}`}>
      <h1 className="mb-4 text-2xl font-extrabold">My availability</h1>

      <AvailabilityManager
        mentorId={mentor.id}
        initialSlots={data ?? []}
      />
    </div>
  );
}
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import { weeklySlots } from "@/lib/availability";
import type { ActionState } from "@/lib/types";

function refresh() {
  revalidatePath("/mentor", "layout");
  revalidatePath("/student/mentors/[id]", "page");
}

function readValues(fd: FormData) {
  return {
    date: String(fd.get("date") ?? ""),
    start: String(fd.get("start") ?? ""),
    end: String(fd.get("end") ?? ""),
    weeks: String(fd.get("weeks") ?? "1"),
  };
}

export async function addSlotAction(
  _: ActionState,
  fd: FormData
): Promise<ActionState> {
  const mentor = await requireRole("mentor");
  const values = readValues(fd);
  let slots;
  try {
    slots = weeklySlots(
      values.date,
      values.start,
      values.end,
      Number(values.weeks)
    );
  } catch (error) {
    return { ok: false, error: (error as Error).message, values };
  }
  const db = await createClient();
  // One INSERT: an overlap in any week rejects the entire batch.
  const { error } = await db.from("availability_slots").insert(
    slots.map(slot => ({ ...slot, mentor_id: mentor.id }))
  );
  if (error) {
    return {
      ok: false,
      values,
      error:
        error.code === "23P01"
          ? "One or more dates overlap an existing slot. No slots were added. Change the date, time or number of weeks."
          : friendlyError(error),
    };
  }
  refresh();
  return {
    ok: true,
    message:
      slots.length === 1
        ? "Slot published."
        : `${slots.length} weekly slots published. Each date can be booked separately.`,
  };
}

export async function editSlotAction(
  id: string,
  _: ActionState,
  fd: FormData
): Promise<ActionState> {
  const mentor = await requireRole("mentor");
  const values = readValues(fd);
  if (!z.string().uuid().safeParse(id).success) {
    return { ok: false, error: "Slot not found.", values };
  }
  let slot;
  try {
    [slot] = weeklySlots(values.date, values.start, values.end, 1);
  } catch (error) {
    return { ok: false, error: (error as Error).message, values };
  }
  const db = await createClient();
  const { data, error } = await db
    .from("availability_slots")
    .update(slot)
    .eq("id", id)
    .eq("mentor_id", mentor.id)
    .eq("status", "open")
    .gt("starts_at", new Date().toISOString())
    .select("id");
  if (error) {
    return {
      ok: false,
      values,
      error:
        error.code === "23P01"
          ? "This time overlaps an existing slot."
          : friendlyError(error),
    };
  }
  if (!data?.length) {
    return {
      ok: false,
      values,
      error:
        "This slot is no longer editable. Refresh availability; it may have been booked or already started.",
    };
  }
  refresh();
  return {
    ok: true,
    message: "Slot updated. Other weekly occurrences are unchanged.",
  };
}

export async function removeSlotAction(id: string): Promise<ActionState> {
  const mentor = await requireRole("mentor");
  if (!z.string().uuid().safeParse(id).success) {
    return { ok: false, error: "Slot not found." };
  }
  const db = await createClient();
  const { data, error } = await db
    .from("availability_slots")
    .delete()
    .eq("id", id)
    .eq("mentor_id", mentor.id)
    .eq("status", "open")
    .gt("starts_at", new Date().toISOString())
    .select("id");
  if (error) return { ok: false, error: friendlyError(error) };
  if (!data?.length) {
    return {
      ok: false,
      error:
        "Only your future, open slots can be removed. Refresh availability.",
    };
  }
  refresh();
  return { ok: true, message: "Slot removed." };
}

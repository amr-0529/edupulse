import { slotToIso, validateSlot } from "@/lib/validation";

export type AvailabilitySlot = {
  id: string;
  starts_at: string;
  ends_at: string;
  status?: string;
};

export function weeklySlots(
  date: string,
  start: string,
  end: string,
  weeks: number,
  now = new Date()
) {
  const problem = validateSlot(date, start, end, now);
  if (problem) throw new Error(problem);
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 12) {
    throw new Error("Choose between 1 and 12 weekly occurrences.");
  }
  return Array.from({ length: weeks }, (_, index) => {
    const day = new Date(`${date}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + index * 7);
    const nextDate = day.toISOString().slice(0, 10);
    return {
      starts_at: slotToIso(nextDate, start),
      ends_at: slotToIso(nextDate, end),
    };
  });
}

export function slotLabel(slot: AvailabilitySlot) {
  const date = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(slot.starts_at));
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  const minutes = Math.round(
    (Date.parse(slot.ends_at) - Date.parse(slot.starts_at)) / 60000
  );
  return `${date} · ${time.format(new Date(slot.starts_at))} – ${time.format(
    new Date(slot.ends_at)
  )} SLT · ${minutes} min`;
}

export interface Msg {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

function timestamp(value: string): string {
  const fraction = value.match(/\.(\d+)/)?.[1] ?? "";
  return new Date(value).toISOString().slice(0, 19) + "." + fraction.padEnd(6, "0");
}

export function compareMessages(a: Msg, b: Msg): number {
  return timestamp(a.created_at).localeCompare(timestamp(b.created_at)) || a.id.localeCompare(b.id);
}

export function mergeMessages(existing: Msg[], incoming: Msg[]): Msg[] {
  const rows = new Map(existing.map((row) => [row.id, row]));
  incoming.forEach((row) => rows.set(row.id, row));
  return [...rows.values()].sort(compareMessages);
}

// Cursor values come from database rows, never from user input.
export function messageCursor(row: Msg, direction: "lt" | "gt"): string {
  return `created_at.${direction}.${row.created_at},and(created_at.eq.${row.created_at},id.${direction}.${row.id})`;
}
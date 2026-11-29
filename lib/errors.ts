import type { PostgrestError } from "@supabase/supabase-js";

/**
 * FR-16.3: never expose technical details. Messages raised by our own RPC functions are
 * written for users, so they are passed through; everything else becomes a generic message.
 */
const BUSINESS_MESSAGES = [
  "This slot is no longer available.", "This mentor is not available for new connections.",
  "This mentor is not available.", "You already sent a request to this mentor.",
  "You are already connected with this mentor.", "This request was already answered.",
  "This request was already answered or was cancelled. Please refresh.",
  "This session time has already passed.", "This session can no longer be cancelled.",
  "Sessions cannot be cancelled after they have started.", "Feedback was already submitted for this session.",
  "You can only rate a completed session.", "A session can only be marked complete after it has ended.",
  "You need an accepted connection with this mentor.", "You already have an open report about this user.",
  "Report not found or already resolved.", "Session not found or not accepted.", "Session not found.",
  "Connection not found.", "Only an accepted connection can be removed.", "You cannot report yourself.",
  "A category with this name already exists.", "Category not found.", "Not allowed.",
  "Slot must start in the future.", "You cannot change your own account status.",
  "Profile not found.", "Choose an active mentoring field.", "Choose a mentoring field.",
  "Enter your LinkedIn profile URL.", "Complete the required profile fields.", "Please log in first.",
];

export function friendlyError(
  err: PostgrestError | { message: string; code?: string } | null
): string {
  if (!err) return "Something went wrong. Please try again.";
  const m = err.message ?? "";
  if (err.code === "23P01" || m.includes("slots_no_overlap"))
    return "This slot overlaps with one you already published.";
  if (err.code === "23505") return "That already exists.";
  if (err.code === "23514" && m.includes("slot"))
    return "A slot must be between 15 and 120 minutes.";
  if (err.code === "42501" || m.includes("row-level security"))
    return "You do not have permission to do that.";
  if (err.code === "P0001" && (BUSINESS_MESSAGES.includes(m) ||
    /^This mentor declined your last request\. You can send a new request after [0-9]{2} [A-Za-z]{3} [0-9]{4}\.$/.test(m))) return m;
  console.error("[edupulse] unexpected database error:", err);
  return "Something went wrong. Please try again.";
}

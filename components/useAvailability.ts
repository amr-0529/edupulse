"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { AvailabilitySlot } from "@/lib/availability";

export function useAvailability(
  mentorId: string,
  initial: AvailabilitySlot[],
  owner = false
) {
  const [slots, setSlots] = useState(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const version = useRef(0);

  const reload = useCallback(async () => {
    const request = ++version.current;
    setBusy(true);
    try {
      const db = createClient();
      let query = db
        .from("availability_slots")
        .select("id,starts_at,ends_at,status")
        .eq("mentor_id", mentorId);
      query = owner
        ? query
            .neq("status", "removed")
            .gt("ends_at", new Date().toISOString())
        : query
            .eq("status", "open")
            .gt("starts_at", new Date().toISOString());
      const result = await query.order("starts_at");
      if (request !== version.current) return;
      if (result.error) throw result.error;
      setSlots(result.data ?? []);
      setNow(Date.now());
      setError("");
    } catch {
      if (request === version.current) {
        setError(
          "Availability could not be refreshed. Check your connection and retry."
        );
      }
    } finally {
      if (request === version.current) setBusy(false);
    }
  }, [mentorId, owner]);

  useEffect(() => {
    const db = createClient();
    const requests = version;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      if (document.visibilityState === "visible") {
        timer = setTimeout(() => void reload(), 200);
      }
    };
    const channel = db
      .channel(`availability:${mentorId}:${owner}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "availability_slots",
          filter: `mentor_id=eq.${mentorId}`,
        },
        refresh
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "sessions",
          filter: `mentor_id=eq.${mentorId}`,
        },
        refresh
      )
      .subscribe(status => {
        if (status === "SUBSCRIBED") refresh();
      });
    refresh();
    // RLS can hide booked/deleted rows from students, so keep a fallback.
    const interval = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      ++requests.current;
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      void db.removeChannel(channel);
    };
  }, [mentorId, owner, reload]);

  return { slots, error, busy, reload, now };
}

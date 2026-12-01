"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function RealtimeBadge({ meId, unread }: { meId: string; unread: number }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      if (document.visibilityState !== "visible") return;
      timer = setTimeout(() => router.refresh(), 250);
    };
    const channel = supabase.channel(`badge:${meId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "connections" }, refresh)
      .subscribe((status) => { if (status === "SUBSCRIBED") refresh(); });

    window.addEventListener("focus", refresh);
    window.addEventListener("edupulse:messages-read", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("edupulse:messages-read", refresh);
      document.removeEventListener("visibilitychange", refresh);
      void supabase.removeChannel(channel);
    };
  }, [meId, router]);

  if (unread <= 0) return null;
  return <span aria-label={`${unread} unread messages`} aria-live="polite"
    className="ml-1 rounded-full bg-danger px-1.5 text-xs text-white">{unread}</span>;
}
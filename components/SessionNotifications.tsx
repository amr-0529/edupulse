"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const SessionCount = createContext<number | null>(null);

export function SessionNotifications({
  mentorId,
  initialCount,
  children,
}: {
  mentorId: string;
  initialCount: number | null;
  children: React.ReactNode;
}) {
  const [count, setCount] = useState(initialCount);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const db = createClient();
    let active = true;
    let version = 0;
    let timer: ReturnType<typeof setTimeout>;

    const load = async () => {
      const request = ++version;
      try {
        const result = await db
          .from("sessions")
          .select("id", { count: "exact", head: true })
          .eq("mentor_id", mentorId)
          .eq("status", "pending")
          .gt("starts_at", new Date().toISOString());
        if (active && request === version) {
          setCount(result.error ? null : result.count ?? 0);
        }
      } catch {
        if (active && request === version) setCount(null);
      }
    };

    const refresh = () => {
      clearTimeout(timer);
      if (document.visibilityState === "visible") {
        timer = setTimeout(() => void load(), 200);
      }
    };

    const changed = () => {
      refresh();
      const editing = document.activeElement?.closest(
        "input,textarea,select,form,dialog"
      );
      if (
        document.visibilityState === "visible" &&
        pathname === "/mentor/sessions" &&
        !editing
      ) {
        router.refresh();
      }
    };

    const channel = db
      .channel(`session-requests:${mentorId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "sessions",
          filter: `mentor_id=eq.${mentorId}`,
        },
        changed
      )
      .subscribe(status => {
        if (status === "SUBSCRIBED") refresh();
      });
    refresh();
    const interval = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      void db.removeChannel(channel);
    };
  }, [mentorId, pathname, router]);

  return (
    <SessionCount.Provider value={count}>
      {children}
    </SessionCount.Provider>
  );
}

export function SessionBadge() {
  const count = useContext(SessionCount);
  if (count === 0) return null;
  return (
    <span
      aria-live="polite"
      aria-label={
        count === null
          ? "Session count unavailable"
          : `${count} pending session requests`
      }
      className="ml-1 rounded-full bg-danger px-1.5 text-xs text-white"
    >
      {count === null ? "!" : count > 99 ? "99+" : count}
    </span>
  );
}

export function SessionNotice() {
  const count = useContext(SessionCount);
  const pathname = usePathname();
  if (pathname !== "/mentor/dashboard" || count === 0) return null;
  return (
    <div
      className="mb-5 rounded-xl border border-line bg-soft p-4"
      role="status"
    >
      <p className="font-semibold">
        {count === null
          ? "Session requests could not be checked."
          : `${count} session request${
              count === 1 ? "" : "s"
            } awaiting your response.`}
      </p>
      <Link
        href="/mentor/sessions"
        className="mt-1 inline-block text-sm text-brand underline"
      >
        Review session requests
      </Link>
    </div>
  );
}

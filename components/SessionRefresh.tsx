"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";

export function SessionRefresh() {
  const router = useRouter();
  const [pending, start] = useTransition();

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    };

    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);

    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  return (
    <button
      type="button"
      className="btn btn-outline btn-sm"
      disabled={pending}
      aria-busy={pending}
      onClick={() => start(() => router.refresh())}
    >
      {pending ? "Refreshing..." : "Refresh status"}
    </button>
  );
}
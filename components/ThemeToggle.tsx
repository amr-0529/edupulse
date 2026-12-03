"use client";

import { useSyncExternalStore } from "react";
import { UiIcon } from "@/components/UiIcon";

type Theme = "light" | "dark" | "system";

let memory: Theme | undefined;

function readTheme(): Theme {
  if (memory) return memory;

  try {
    const value = localStorage.getItem("theme");
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

function applyTheme() {
  const theme = readTheme();

  document.documentElement.dataset.theme =
    theme === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : theme;
}

function subscribe(changed: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");

  const update = () => {
    applyTheme();
    changed();
  };

  const storage = (event: StorageEvent) => {
    if (event.key === "theme" || event.key === null) {
      memory = undefined;
      update();
    }
  };

  applyTheme();
  window.addEventListener("storage", storage);
  window.addEventListener("edupulse:theme", update);
  media.addEventListener("change", update);

  return () => {
    window.removeEventListener("storage", storage);
    window.removeEventListener("edupulse:theme", update);
    media.removeEventListener("change", update);
  };
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(
    subscribe,
    readTheme,
    (): Theme => "system"
  );

  function toggle() {
    const next: Theme =
      theme === "dark" ? "light" : theme === "light" ? "system" : "dark";

    memory = next;

    try {
      localStorage.setItem("theme", next);
    } catch {
      // Keep working when storage is blocked.
    }

    window.dispatchEvent(new Event("edupulse:theme"));
  }

  const label =
    theme === "dark"
      ? "Switch to light theme"
      : theme === "light"
        ? "Use system theme"
        : "Switch to dark theme";

  const icon =
    theme === "dark" ? "sun" : theme === "light" ? "theme" : "moon";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-card p-0 text-ink hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
    >
      <UiIcon name={icon} />
    </button>
  );
}
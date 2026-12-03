"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
} from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import s from "./Dashboard.module.css";

const query = "(max-width: 899px)";

function subscribe(changed: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
}

const snapshot = () => window.matchMedia(query).matches;
const serverSnapshot = () => false;

export function ResponsiveNavigation({
  home,
  children,
}: {
  home: string;
  children: React.ReactNode;
}) {
  const mobile = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const pathname = usePathname();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    if (dialog.current?.open) dialog.current.close();
    trigger.current?.setAttribute("aria-expanded", "false");
  }, []);

  useEffect(() => {
    close();
  }, [pathname, close]);

  useEffect(() => {
    const resize = () => {
      if (!window.matchMedia(query).matches) close();
    };

    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [close]);

  if (!mobile) {
    return <div className={s.desktopNav}>{children}</div>;
  }

  return (
    <header className={s.mobileTop}>
      <Link
        href={home}
        className={s.mobileBrand}
        aria-label="EduPulse dashboard"
      >
        <Image
          src="/icon.svg"
          alt=""
          width={32}
          height={32}
          unoptimized
        />
        <span>EduPulse</span>
      </Link>

      <div className={s.controls}>
        <ThemeToggle />

        <button
          ref={trigger}
          type="button"
          className={s.menuButton}
          aria-controls={id}
          aria-expanded="false"
          aria-haspopup="dialog"
          onClick={() => {
            if (!dialog.current?.open) dialog.current?.showModal();
            trigger.current?.setAttribute("aria-expanded", "true");
          }}
        >
          Menu
        </button>
      </div>

      <dialog
        ref={dialog}
        id={id}
        className={s.drawer}
        aria-label="Workspace navigation"
        onClose={() => {
          trigger.current?.setAttribute("aria-expanded", "false");
          trigger.current?.focus();
        }}
        onClick={event => {
          if ((event.target as HTMLElement).closest("a[href]")) {
            close();
          }

          if (event.target === event.currentTarget) {
            const bounds = event.currentTarget.getBoundingClientRect();

            if (
              event.clientX < bounds.left ||
              event.clientX > bounds.right ||
              event.clientY < bounds.top ||
              event.clientY > bounds.bottom
            ) {
              close();
            }
          }
        }}
      >
        <button
          type="button"
          className={s.drawerClose}
          onClick={close}
          aria-label="Close navigation"
          autoFocus
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>

        {children}
      </dialog>
    </header>
  );
}
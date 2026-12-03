import Image from "next/image";
import Link from "next/link";
import { signOutAction } from "@/app/actions/auth";
import { NavLink } from "@/components/NavLink";
import { ThemeToggle } from "@/components/ThemeToggle";
import { RealtimeBadge } from "@/components/RealtimeBadge";
import { SessionBadge } from "@/components/SessionNotifications";
import { Brand } from "@/components/Brand";
import { ResponsiveNavigation } from "@/components/ResponsiveNavigation";
import { UiIcon, type IconName } from "@/components/UiIcon";
import type { Role } from "@/lib/types";
import s from "./Dashboard.module.css";

const NAV: Record<Role, [string, string][]> = {
  student: [
    ["/student/dashboard", "Dashboard"],
    ["/student/discover", "Find mentors"],
    ["/student/connections", "Connections"],
    ["/student/messages", "Messages"],
    ["/student/sessions", "Sessions"],
    ["/student/profile", "Profile"],
  ],
  mentor: [
    ["/mentor/dashboard", "Dashboard"],
    ["/mentor/requests", "Requests"],
    ["/mentor/availability", "Availability"],
    ["/mentor/messages", "Messages"],
    ["/mentor/sessions", "Sessions"],
    ["/mentor/profile", "Profile"],
  ],
  admin: [
    ["/admin/dashboard", "Overview"],
    ["/admin/approvals", "Mentor approvals"],
    ["/admin/users", "Users"],
    ["/admin/reports", "Reports"],
    ["/admin/categories", "Categories"],
  ],
};

const TITLES: Record<Role, string> = {
  student: "Student workspace",
  mentor: "Mentor workspace",
  admin: "Administration",
};

const ICONS: Record<string, IconName> = {
  dashboard: "dashboard",
  discover: "search",
  connections: "users",
  requests: "users",
  messages: "message",
  sessions: "calendar",
  availability: "calendar",
  profile: "profile",
  approvals: "shield",
  users: "users",
  reports: "report",
  categories: "categories",
};

export function Shell({
  role,
  name,
  meId,
  unread = 0,
  children,
}: {
  role: Role;
  name: string;
  meId: string;
  unread?: number;
  children: React.ReactNode;
}) {
  return (
    <div className={s.workspace}>
      <a href="#workspace-content" className={s.skip}>
        Skip to content
      </a>

      <ResponsiveNavigation home={NAV[role][0][0]}>
        <aside className={s.sidebar}>
          <div>
            <Link
              href={NAV[role][0][0]}
              className={s.logo}
              aria-label="EduPulse dashboard"
            >
              <Image
                src="/icon.svg"
                alt=""
                width={36}
                height={36}
                unoptimized
              />
              <span>EduPulse</span>
            </Link>

            <p className={s.role}>{TITLES[role]}</p>
          </div>

          <nav
            className={s.navigation}
            aria-label={`${TITLES[role]} navigation`}
          >
            {NAV[role].map(([href, label]) => (
              <NavLink key={href} href={href}>
                <UiIcon
                  name={ICONS[href.split("/").pop()!] ?? "dashboard"}
                />
                <span className={s.navLabel}>{label}</span>

                {label === "Messages" && (
                  <RealtimeBadge meId={meId} unread={unread} />
                )}

                {role === "mentor" && label === "Sessions" && (
                  <SessionBadge />
                )}
              </NavLink>
            ))}
          </nav>

          <div className={s.account}>
            <strong>{name}</strong>
            <p>Signed in as {role}</p>

            <form action={signOutAction} className={s.mobileLogout}>
              <button
                className="btn btn-outline btn-sm"
                type="submit"
              >
                Log out
              </button>
            </form>
          </div>
        </aside>
      </ResponsiveNavigation>

      <div className={s.body}>
        <header className={s.topbar}>
          <strong>{TITLES[role]}</strong>

          <div className={s.controls}>
            <ThemeToggle />

            <form action={signOutAction}>
              <button
                className="btn btn-outline btn-sm"
                type="submit"
              >
                Log out
              </button>
            </form>
          </div>
        </header>

        <main
          id="workspace-content"
          tabIndex={-1}
          className={s.main}
        >
          {children}
        </main>
      </div>
    </div>
  );
}

export function PublicTop() {
  return (
    <header className="border-b border-line bg-card">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4">
        <Brand />

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/#questions"
            className="text-sm text-muted underline"
          >
            Help
          </Link>
          <ThemeToggle />
          <Link href="/login" className="btn btn-outline btn-sm">
            Log in
          </Link>
          <Link href="/register" className="btn btn-sm">
            Join EduPulse
          </Link>
        </div>
      </div>
    </header>
  );
}

export function avatarUrl(
  path: string | null | undefined
): string | null {
  if (!path || !process.env.NEXT_PUBLIC_SUPABASE_URL) return null;

  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${path}`;
}

export function Avatar({
  name,
  path,
  size = 44,
}: {
  name: string;
  path?: string | null;
  size?: number;
}) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  const url = avatarUrl(path);

  if (url) {
    return (
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        className="flex-none rounded-full border border-line object-cover"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      aria-hidden
      className="grid h-11 w-11 flex-none place-items-center rounded-full border border-line bg-soft text-lg font-bold text-brand"
      style={{ width: size, height: size }}
    >
      {initial}
    </div>
  );
}

export function Badge({
  children,
  tone = "ok",
}: {
  children: React.ReactNode;
  tone?: "ok" | "warn" | "bad" | "muted";
}) {
  const t = {
    ok: "bg-soft text-brand",
    warn: "bg-soft text-warn",
    bad: "bg-soft text-danger",
    muted: "bg-soft text-muted",
  }[tone];

  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${t}`}
    >
      {children}
    </span>
  );
}

export function Rating({
  avg,
  count,
}: {
  avg: number | null | undefined;
  count: number | null | undefined;
}) {
  if (!count || avg === null || avg === undefined) {
    return <span className="text-xs text-muted">No reviews yet</span>;
  }

  return (
    <span
      className="text-sm font-semibold"
      aria-label={`Rated ${avg} out of 5 from ${count} review${count === 1 ? "" : "s"}`}
    >
      <span className="text-warn" aria-hidden>★</span>{" "}
      {Number(avg).toFixed(1)}{" "}
      <span className="font-normal text-muted">({count})</span>
    </span>
  );
}

export function Stars({ value }: { value: number }) {
  return (
    <span
      className="text-warn"
      role="img"
      aria-label={`${value} out of 5 stars`}
    >
      {"★".repeat(value)}
      <span className="text-line">{"★".repeat(5 - value)}</span>
    </span>
  );
}

export function Empty({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="card text-center">
      <p className="font-semibold">{title}</p>
      {children && (
        <div className="mt-2 text-sm text-muted">{children}</div>
      )}
    </div>
  );
}
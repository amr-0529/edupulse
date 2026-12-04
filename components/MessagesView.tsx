import ui from "@/components/Operations.module.css";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ChatClient } from "@/components/ChatClient";
import { Avatar } from "@/components/Shell";
import { one } from "@/lib/queries";
import type { Msg } from "@/lib/chat";
import type { Role } from "@/lib/types";

type Person = { full_name: string; avatar_path: string | null };

type Conn = {
  id: string;
  status: "accepted" | "removed";
  student_id: string;
  mentor_id: string;
  student: Person | Person[] | null;
  mentor: Person | Person[] | null;
};

export async function MessagesView({
  role,
  meId,
  selected,
}: {
  role: Role;
  meId: string;
  selected?: string;
}) {
  const supabase = await createClient();
  const base = role === "student" ? "/student" : "/mentor";

  const { data, error } = await supabase
    .from("connections")
    .select(
      "id, status, student_id, mentor_id, student:profiles!connections_student_id_fkey(full_name, avatar_path), mentor:profiles!connections_mentor_id_fkey(full_name, avatar_path)"
    )
    .eq(role === "student" ? "student_id" : "mentor_id", meId)
    .in("status", ["accepted", "removed"])
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (error) {
    return (
      <div className="card" role="alert">
        Messages could not be loaded. Refresh to retry.
      </div>
    );
  }

  const convs = ((data ?? []) as unknown as Conn[]).map((c) => {
    const other = role === "student" ? one(c.mentor) : one(c.student);

    return {
      id: c.id,
      readOnly: c.status === "removed",
      otherId: role === "student" ? c.mentor_id : c.student_id,
      otherName: other?.full_name ?? "Unknown user",
      otherAvatar: other?.avatar_path ?? null,
    };
  });

  if (!convs.length) {
    return (
      <div className="card text-center">
        <p className="font-semibold">No conversations yet</p>
        <p className="mt-2 text-sm text-muted">
          {role === "student" ? (
            <>
              Once a mentor accepts your request you can chat here.{" "}
              <Link className="text-brand underline" href="/student/discover">
                Find a mentor
              </Link>.
            </>
          ) : (
            "Accept a student's request to start a conversation."
          )}
        </p>
      </div>
    );
  }

  const active = convs.find((c) => c.id === selected) ?? convs[0];

  const [history, permission] = await Promise.all([
    supabase
      .from("messages")
      .select("id, sender_id, body, created_at")
      .eq("connection_id", active.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(51),
    supabase.rpc("chat_enabled", { p_connection: active.id }),
  ]);

  const rows = (history.data ?? []) as Msg[];

  return (
    <div className={ui.messages}>
      <aside
        aria-label="Conversations"
        className={`card ${ui.conversations}`}
      >
        {convs.map((c) => (
          <Link
            key={c.id}
            href={`${base}/messages?c=${c.id}`}
            aria-current={c.id === active.id ? "page" : undefined}
            className={ui.conversation}
          >
            <Avatar name={c.otherName} path={c.otherAvatar} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{c.otherName}</p>
              <p className="text-xs text-muted">
                {c.readOnly ? "Connection ended - read-only" : "Active"}
              </p>
            </div>
          </Link>
        ))}
      </aside>

      {history.error ? (
        <div className="card" role="alert">
          Chat history could not be loaded. Refresh to retry.
        </div>
      ) : (
        <ChatClient
          key={active.id}
          connectionId={active.id}
          meId={meId}
          otherName={active.otherName}
          otherId={active.otherId}
          otherAvatar={active.otherAvatar}
          readOnly={
            active.readOnly || !!permission.error || permission.data !== true
          }
          hasMore={rows.length > 50}
          initial={rows.slice(0, 50).reverse()}
        />
      )}
    </div>
  );
}
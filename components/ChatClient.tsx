"use client";

import ui from "@/components/Operations.module.css";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { chatMessageSchema } from "@/lib/validation";
import { mergeMessages, messageCursor, type Msg } from "@/lib/chat";
import { ReportUser } from "@/components/session-ui";
import { Avatar } from "@/components/Shell";

export type { Msg } from "@/lib/chat";

export function ChatClient({
  connectionId,
  meId,
  otherName,
  otherId,
  otherAvatar,
  readOnly,
  hasMore: initialHasMore,
  initial,
}: {
  connectionId: string;
  meId: string;
  otherName: string;
  otherId: string;
  otherAvatar: string | null;
  readOnly: boolean;
  hasMore: boolean;
  initial: Msg[];
}) {
  const supabase = useMemo(() => createClient(), []);
  const [msgs, setMsgs] = useState(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [live, setLive] = useState(false);
  const [allowed, setAllowed] = useState(!readOnly);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const sendLock = useRef(false);
  const olderLock = useRef(false);
  const cursor = useRef<Msg | null>(initial.at(-1) ?? null);
  const keepBottom = useRef(true);
  const bottom = useRef<HTMLDivElement>(null);
  const locked = readOnly || !allowed;

  const merge = useCallback((rows: Msg[]) => {
    if (rows.length) {
      setMsgs((previous) => mergeMessages(previous, rows));
    }
  }, []);

  useEffect(() => {
    let stopped = false;
    let syncing = false;
    let again = false;
    let needsRead = true;

    async function sync() {
      if (stopped || document.visibilityState !== "visible") return;
      if (syncing) {
        again = true;
        return;
      }

      syncing = true;

      try {
        const permission = await supabase.rpc("chat_enabled", {
          p_connection: connectionId,
        });

        if (stopped) return;
        setAllowed(!permission.error && permission.data === true);
        if (permission.error) throw permission.error;

        // Realtime events never advance this cursor: reconnect must fill every gap.
        for (;;) {
          let query = supabase
            .from("messages")
            .select("id, sender_id, body, created_at")
            .eq("connection_id", connectionId)
            .order("created_at", { ascending: true })
            .order("id", { ascending: true })
            .limit(100);

          if (cursor.current) {
            query = query.or(messageCursor(cursor.current, "gt"));
          }

          const result = await query;

          if (stopped) return;
          if (result.error) throw result.error;

          const rows = (result.data ?? []) as Msg[];
          merge(rows);

          if (rows.some((row) => row.sender_id !== meId)) {
            needsRead = true;
          }

          if (rows.length) cursor.current = rows[rows.length - 1];
          if (rows.length < 100) break;
        }

        if (needsRead && document.visibilityState === "visible") {
          needsRead = false;

          const result = await supabase.rpc("mark_conversation_read", {
            p_connection_id: connectionId,
          });

          if (stopped) return;

          if (result.error) {
            needsRead = true;
            throw result.error;
          }

          window.dispatchEvent(new Event("edupulse:messages-read"));
        }

        setSyncError(null);
      } catch {
        if (!stopped) {
          setSyncError("Chat could not sync. Check your connection and retry.");
        }
      } finally {
        syncing = false;

        if (again && !stopped) {
          again = false;
          void sync();
        }
      }
    }

    const refresh = () => {
      void sync();
    };

    const channel = supabase
      .channel(`conversation:${connectionId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `connection_id=eq.${connectionId}`,
        },
        (payload) => {
          if (stopped) return;

          const row = payload.new as Msg;
          merge([row]);

          if (row.sender_id !== meId) needsRead = true;
          void sync();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "connections",
          filter: `id=eq.${connectionId}`,
        },
        refresh
      )
      .subscribe((status) => {
        if (stopped) return;
        setLive(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") void sync();
      });

    void sync();

    const poll = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("edupulse:chat-sync", refresh);
    document.addEventListener("visibilitychange", refresh);

    return () => {
      stopped = true;
      clearInterval(poll);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("edupulse:chat-sync", refresh);
      document.removeEventListener("visibilitychange", refresh);
      void supabase.removeChannel(channel);
    };
  }, [supabase, connectionId, meId, merge]);

  useEffect(() => {
    if (keepBottom.current) {
      bottom.current?.scrollIntoView({ block: "end" });
    }
  }, [msgs]);

  async function loadOlder() {
    if (olderLock.current || !msgs.length) return;

    olderLock.current = true;
    setLoadingOlder(true);
    setError(null);

    try {
      const result = await supabase
        .from("messages")
        .select("id, sender_id, body, created_at")
        .eq("connection_id", connectionId)
        .or(messageCursor(msgs[0], "lt"))
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(51);

      if (result.error) throw result.error;

      const rows = (result.data ?? []) as Msg[];
      keepBottom.current = false;
      merge(rows.slice(0, 50));
      setHasMore(rows.length > 50);
    } catch {
      setError("Older messages could not be loaded. Please try again.");
    } finally {
      olderLock.current = false;
      setLoadingOlder(false);
    }
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (sendLock.current || locked) return;

    const parsed = chatMessageSchema.safeParse(text);

    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    sendLock.current = true;
    setSending(true);
    setError(null);

    try {
      const result = await supabase
        .from("messages")
        .insert({
          connection_id: connectionId,
          sender_id: meId,
          body: parsed.data,
        })
        .select("id, sender_id, body, created_at")
        .single();

      if (result.error || !result.data) {
        throw result.error ?? new Error("No message returned");
      }

      keepBottom.current = true;
      merge([result.data as Msg]);
      setText("");
    } catch {
      setError(
        "Sending could not be confirmed. Your text is kept. Check the history before retrying."
      );
      window.dispatchEvent(new Event("edupulse:chat-sync"));
    } finally {
      sendLock.current = false;
      setSending(false);
    }
  }

  return (
    <div className={`card ${ui.chat}`}>
      <div className={ui.chatHeader}>
        <Link href={`/profile/${otherId}`} className={ui.chatPerson}>
          <Avatar name={otherName} path={otherAvatar} size={32} />
          <h2 className="font-semibold">{otherName}</h2>
        </Link>

        <span
          className={`${ui.chatStatus} ${
            live && !locked ? "text-brand" : "text-muted"
          }`}
        >
          {locked ? "Read-only" : live ? "Live" : "Reconnecting..."}
        </span>
      </div>

      <div className={ui.report}>
        <ReportUser userId={otherId} name={otherName} />
      </div>

      <div
        className={ui.history}
        aria-live="polite"
        onScroll={(event) => {
          const box = event.currentTarget;
          keepBottom.current =
            box.scrollHeight - box.scrollTop - box.clientHeight < 80;
        }}
      >
        {hasMore && (
          <div className="text-center">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={loadOlder}
              disabled={loadingOlder}
            >
              {loadingOlder ? "Loading..." : "Load older messages"}
            </button>
          </div>
        )}

        {!msgs.length && (
          <p className="text-center text-sm text-muted">
            {locked ? "No messages." : "No messages yet. Say hello!"}
          </p>
        )}

        {msgs.map((row) => (
          <div
            key={row.id}
            className={`flex ${
              row.sender_id === meId ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`${ui.bubble} ${
                row.sender_id === meId
                  ? "bg-brand text-brand-fg"
                  : "bg-soft"
              }`}
            >
              <p className="whitespace-pre-wrap break-words">{row.body}</p>
            </div>
          </div>
        ))}

        <div ref={bottom} />
      </div>

      {syncError && (
        <p className="field-error px-3" role="alert">
          {syncError}{" "}
          <button
            type="button"
            className="underline"
            onClick={() =>
              window.dispatchEvent(new Event("edupulse:chat-sync"))
            }
          >
            Retry
          </button>
        </p>
      )}

      {error && (
        <p className="field-error px-3" role="alert">
          {error}
        </p>
      )}

      {locked ? (
        <p className="border-t border-line p-3 text-center text-sm text-muted">
          Sending is unavailable for this connection. Existing messages remain
          readable.
        </p>
      ) : (
        <form onSubmit={send} className={ui.composer}>
          <div className={ui.composeRow}>
            <input
              className={`input ${ui.messageInput}`}
              value={text}
              onChange={(event) => setText(event.target.value)}
              disabled={sending}
              maxLength={1000}
              placeholder="Type a message..."
              aria-label="Message"
            />

            <button
              className={`btn ${ui.send}`}
              disabled={sending}
              type="submit"
              aria-busy={sending}
            >
              {sending ? "Sending..." : "Send"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
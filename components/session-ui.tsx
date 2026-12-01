"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { setMeetingLinkAction, submitFeedbackAction, reportUserAction } from "@/app/actions/sessions";
import { editSlotAction } from "@/app/actions/availability";
import { resolveReportAction, saveCategoryAction } from "@/app/actions/admin";
import { setAvatarAction } from "@/app/actions/profile";
import { FieldError, FormMessage, SubmitButton } from "@/components/ui";
import { Avatar } from "@/components/Shell";
import { createClient } from "@/lib/supabase/client";
import { initialState } from "@/lib/types";
import { shrinkImage } from "@/lib/image";
import { validateAvatarFile, validateAvatarOutput, validateSlot, formErrors,
  feedbackSchema, reportSchema, meetingLinkSchema, categorySchema } from "@/lib/validation";
import { useClientValidation } from "@/components/useClientValidation";

export { BookingPanel as SessionRequestPanel } from "@/components/BookingPanel";

export function MeetingLinkForm({ sessionId, current }: { sessionId: string; current: string | null }) {
  const [link, setLink] = useState(current ?? "");
  const [server, action, pending] = useActionState(setMeetingLinkAction.bind(null, sessionId), initialState);
  const cv = useClientValidation((fd) => {
    const result = meetingLinkSchema.safeParse(String(fd.get("link") ?? ""));
    return result.success ? null : { link: result.error.issues[0].message };
  });
  const state = cv.merge(server);
  return <form action={action} onSubmit={cv.onSubmit} noValidate className="mt-2">
    <div className="flex flex-wrap items-start gap-2">
      <input name="link" type="url" maxLength={300} value={link} onChange={(e) => setLink(e.target.value)}
        disabled={pending} aria-label="HTTPS meeting link" placeholder="https://meet.google.com/..." className="input max-w-md" />
      <SubmitButton isPending={pending} className="btn-outline btn-sm" pending="Saving...">Save link</SubmitButton>
    </div>
    <FieldError state={state} name="link" /><FormMessage state={state} />
  </form>;
}

export function FeedbackForm({ sessionId }: { sessionId: string }) {
  const [rating, setRating] = useState("");
  const [comment, setComment] = useState("");
  const [server, action, pending] = useActionState(submitFeedbackAction, initialState);
  const cv = useClientValidation((fd) => formErrors(feedbackSchema, {
    sessionId: fd.get("sessionId"), rating: fd.get("rating") ?? "", comment: fd.get("comment") ?? "",
  }));
  const state = cv.merge(server);
  if (server.ok) return <FormMessage state={server} />;
  return <form action={action} onSubmit={cv.onSubmit} noValidate className="mt-3 rounded-xl border border-line p-3">
    <input type="hidden" name="sessionId" value={sessionId} />
    <fieldset disabled={pending}>
      <legend className="text-sm font-semibold">How was this session?</legend>
      <div className="mt-1 flex gap-3">
        {[1, 2, 3, 4, 5].map((n) => <label key={n} className="flex items-center gap-1 text-sm">
          <input type="radio" name="rating" value={n} checked={rating === String(n)} onChange={(e) => setRating(e.target.value)} /> {n} ★
        </label>)}
      </div>
      <FieldError state={state} name="rating" />
      <textarea name="comment" rows={2} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)}
        aria-label="Feedback comment (optional)" className="input mt-2" placeholder="Comment (optional)" />
      <FieldError state={state} name="comment" />
    </fieldset>
    <FormMessage state={state} />
    <SubmitButton isPending={pending} className="mt-3 btn-sm" pending="Saving...">Submit feedback</SubmitButton>
  </form>;
}

export function ReportUser({ userId, name }: { userId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [server, action, pending] = useActionState(reportUserAction, initialState);
  const cv = useClientValidation((fd) => formErrors(reportSchema, { userId: fd.get("userId"), reason: fd.get("reason") ?? "" }));
  const state = cv.merge(server);
  if (server.ok) return <FormMessage state={server} />;
  if (!open) return <button type="button" className="text-xs text-muted underline" onClick={() => setOpen(true)}>Report {name}</button>;
  return <form action={action} onSubmit={cv.onSubmit} noValidate className="mt-2 rounded-xl border border-line p-3">
    <input type="hidden" name="userId" value={userId} />
    <textarea name="reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)}
      disabled={pending} aria-label="Report reason" className="input" placeholder={`Why are you reporting ${name}?`} />
    <FieldError state={state} name="reason" /><FormMessage state={state} />
    <div className="mt-2 flex gap-2">
      <SubmitButton isPending={pending} className="btn-sm" pending="Sending...">Send report</SubmitButton>
      <button type="button" disabled={pending} className="btn btn-outline btn-sm" onClick={() => setOpen(false)}>Cancel</button>
    </div>
  </form>;
}

export function EditSlotForm({ slotId, date, start, end }: { slotId: string; date: string; start: string; end: string }) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({ date, start, end });
  const [server, action, pending] = useActionState(editSlotAction.bind(null, slotId), initialState);
  const [clientError, setClientError] = useState<string | null>(null);
  const state = clientError ? { ok: false, error: clientError } : server;
  if (!open) return <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen(true)}>Edit</button>;
  return <form action={action} noValidate onSubmit={(e) => {
    const problem = validateSlot(values.date, values.start, values.end);
    setClientError(problem);
    if (problem) e.preventDefault();
  }} className="flex flex-wrap items-end gap-2">
    {(["date", "start", "end"] as const).map((key) => <input key={key} name={key}
      type={key === "date" ? "date" : "time"} value={values[key]}
      onChange={(e) => setValues({ ...values, [key]: e.target.value })}
      disabled={pending} aria-label={`${key} (Sri Lanka time)`} className="input w-auto" required />)}
    <SubmitButton isPending={pending} className="btn-sm" pending="Saving...">Save</SubmitButton>
    <button type="button" disabled={pending} className="btn btn-outline btn-sm" onClick={() => setOpen(false)}>Close</button>
    <div className="w-full"><FormMessage state={state} /></div>
  </form>;
}

export function ResolveReportForm({ reportId }: { reportId: string }) {
  const [note, setNote] = useState("");
  const [state, action, pending] = useActionState(resolveReportAction.bind(null, reportId), initialState);
  if (state.ok) return <FormMessage state={state} />;
  return <form action={action} className="mt-2 flex flex-wrap items-start gap-2">
    <input name="note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} disabled={pending}
      aria-label="Resolution note (optional)" placeholder="Resolution note (optional)" className="input max-w-md" />
    <SubmitButton isPending={pending} className="btn-sm" pending="Saving...">Mark resolved</SubmitButton>
    <div className="w-full"><FieldError state={state} name="note" /><FormMessage state={state} /></div>
  </form>;
}

export function CategoryForm({ id, name, active }: { id: string; name: string; active: boolean }) {
  const [value, setValue] = useState(name);
  const [server, action, pending] = useActionState(saveCategoryAction.bind(null, id, active), initialState);
  const cv = useClientValidation((fd) => formErrors(categorySchema, { name: fd.get("name") ?? "" }));
  const state = cv.merge(server);
  return <form action={action} onSubmit={cv.onSubmit} noValidate className="flex flex-wrap items-start gap-2">
    <input name="name" value={value} onChange={(e) => setValue(e.target.value)} disabled={pending} maxLength={60}
      aria-label="Category name" placeholder={id === "new" ? "New category name" : undefined} className="input max-w-sm" />
    <SubmitButton isPending={pending} className="btn-sm" pending="Saving...">{id === "new" ? "Add category" : "Rename"}</SubmitButton>
    <div className="w-full"><FieldError state={state} name="name" /><FormMessage state={state} /></div>
  </form>;
}

export function AvatarUploader({ userId, name, path }: { userId: string; name: string; path: string | null }) {
  const router = useRouter();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || lock.current) return;
    const problem = validateAvatarFile(file.type, file.size);
    if (problem) { setMsg({ text: problem, bad: true }); return; }
    lock.current = true;
    setBusy(true);
    setMsg(null);
    try {
      const upload = await shrinkImage(file);
      const tooBig = validateAvatarOutput(upload.size);
      if (tooBig) throw new Error(tooBig);
      const type = upload.type === "image/png" ? "image/png" : "image/jpeg";
      const newPath = `${userId}/${Date.now()}.${type === "image/png" ? "png" : "jpg"}`;
      const supabase = createClient();
      const result = await supabase.storage.from("avatars").upload(newPath, upload, { contentType: type, upsert: false });
      if (result.error) throw new Error("Upload failed. Please try again.");
      const saved = await setAvatarAction(newPath);
      if (!saved.ok) throw new Error(saved.error ?? "Photo could not be saved.");
      setMsg({ text: saved.message ?? "Photo updated." });
      router.refresh();
    } catch (error) {
      setMsg({ text: error instanceof Error ? error.message : "Photo could not be uploaded. Please try again.", bad: true });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return <div className="card mb-4 flex max-w-xl flex-wrap items-center gap-4">
    <Avatar name={name} path={path} size={64} />
    <div>
      <p className="text-sm font-semibold">Profile photo</p>
      <label className="btn btn-outline btn-sm mt-2 inline-block cursor-pointer">
        {busy ? "Working..." : path ? "Change photo" : "Upload photo"}
        <input type="file" accept="image/png,image/jpeg" className="sr-only" disabled={busy} onChange={onFile} />
      </label>
      {msg && <p role={msg.bad ? "alert" : "status"} className={`mt-2 text-sm font-semibold ${msg.bad ? "text-danger" : "text-brand"}`}>{msg.text}</p>}
    </div>
  </div>;
}
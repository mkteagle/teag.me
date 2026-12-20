"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, ChevronDown, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { limits, parseChallenge, type Challenge } from "@/lib/android-challenge";

const initial = {
  title: "Today’s mystery QR",
  body: "Can you solve today’s riddle? Tap to scan the code.",
  question: "",
  answer: "",
};
const fields = {
  title: "Notification title",
  body: "Notification message",
  question: "Question or text to encode",
  answer: "Answer to reveal",
};

export default function AndroidComposer() {
  const [draft, setDraft] = useState(initial);
  const [image, setImage] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");
  const confirm = useRef<HTMLDialogElement>(null);
  const challenge = parseChallenge(draft);

  useEffect(() => {
    let canceled = false;
    setImage("");
    const text = draft.question.trim();
    if (text) void import("qrcode").then(qr => qr.toDataURL(text, { width: 400, margin: 4 }))
      .then(url => { if (!canceled) setImage(url); })
      .catch(() => { if (!canceled) setStatus("Could not generate a preview. Try shorter text."); });
    return () => { canceled = true; };
  }, [draft.question]);

  async function send() {
    if (!challenge || sending) return;
    setSending(true);
    setStatus("");
    try {
      const res = await fetch("/api/admin/android", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(challenge),
      });
      const data = await res.json();
      if (!res.ok || !data.messageId) {
        setStatus(data.error || "Send unconfirmed. Check before retrying.");
        return;
      }
      setStatus("Firebase accepted the Android notification. Delivery depends on device availability.");
      setDraft(initial);
    } catch {
      setStatus("Send unconfirmed. Check before retrying.");
    } finally {
      setSending(false);
      confirm.current?.close();
    }
  }

  return (
    <details className="group mb-6 rounded-2xl border bg-card text-card-foreground">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-5 font-semibold">
        <Bell size={19} /> Android notifications
        <ChevronDown className="ml-auto group-open:rotate-180" size={18} />
      </summary>
      <div className="grid gap-6 border-t p-5 md:grid-cols-2">
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Send a new QR challenge to Android users in their first 14 days with reminders on. Each send replaces the current mystery code.</p>
          {(Object.keys(fields) as (keyof Challenge)[]).map(field => (
            <label key={field} className="block space-y-1 text-sm font-medium">
              <span>{fields[field]}</span>
              <span className="float-right text-xs tabular-nums text-muted-foreground">{draft[field].length}/{limits[field]}</span>
              <Input value={draft[field]} maxLength={limits[field]} disabled={sending}
                onChange={e => { setStatus(""); setDraft({ ...draft, [field]: e.target.value }); }} />
            </label>
          ))}
        </div>
        <div className="flex flex-col items-center justify-center gap-4 rounded-xl bg-muted/60 p-5">
          <div className="w-full rounded-2xl border bg-background p-4 text-sm shadow-sm">
            <p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground"><Bell size={14} /> teag.me Scanner · now</p>
            <p className="break-words font-semibold">{draft.title}</p>
            <p className="break-words">{draft.body}</p>
          </div>
          {image ? <img width={184} height={184} src={image} alt="Preview of the QR code for this question" className="rounded-xl" /> :
            <div className="flex h-44 items-center text-sm text-muted-foreground">Enter a question to preview the QR code.</div>}
          <Button disabled={!image || !challenge || sending} onClick={() => confirm.current?.showModal()}>
            <Send size={16} /> Review notification
          </Button>
          <p role="status" className="text-sm">{status}</p>
        </div>
      </div>
      <dialog ref={confirm} aria-labelledby="send-title" className="m-auto w-11/12 max-w-md rounded-2xl border bg-card p-6 text-card-foreground shadow-xl backdrop:bg-black/50"
        onCancel={e => { if (sending) e.preventDefault(); }}>
        <h2 id="send-title" className="text-xl font-semibold">Send to Android now?</h2>
        <p className="my-3 text-sm">All Android challenge participants with reminders enabled can receive this message. It cannot be recalled.</p>
        <div className="space-y-1 break-words rounded-xl bg-muted p-4 text-sm">
          <strong>{draft.title}</strong><p>{draft.body}</p>
          <p className="border-t pt-2">{draft.question}</p>
          <p className="text-muted-foreground">{draft.answer}</p>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" disabled={sending} onClick={() => confirm.current?.close()}>Cancel</Button>
          <Button onClick={send} disabled={sending}>{sending ? "Sending…" : "Send now"}</Button>
        </div>
      </dialog>
    </details>
  );
}

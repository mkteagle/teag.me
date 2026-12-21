"use client";

import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type Inbox = {
  testers: { email: string; at: string }[];
  accounts: { total: number; through: string | null };
};

const endpoint = "/api/admin/notifications";

export function OwnerNotifications() {
  const [data, setData] = useState<Inbox>();
  const [open, setOpen] = useState(false);
  const [revision, refresh] = useState(0);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const total = data ? data.testers.length + data.accounts.total : 0;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let loading = false;
    async function load() {
      if (loading) return;
      loading = true;
      try {
        const response = await fetch(endpoint, { signal, cache: "no-store" });
        if (!response.ok) {
          if (response.status === 403 && !signal.aborted) setData(undefined);
          throw new Error();
        }
        const inbox = await response.json();
        if (!signal.aborted) {
          setData(inbox);
          setFailed(false);
        }
      } catch {
        if (!signal.aborted) setFailed(true);
      } finally {
        loading = false;
      }
    }
    void load();
    const timer = window.setInterval(load, 60000);
    window.addEventListener("focus", load);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [revision]);

  async function acknowledge(body: { email: string } | { through: string }) {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error();
      refresh(value => value + 1);
    } catch {
      setMessage("Couldn’t save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={value => {
      setOpen(value);
      if (value) {
        setMessage("");
        refresh(n => n + 1);
      }
    }}>
      <DialogTrigger className="relative grid size-10 place-items-center rounded-full hover:bg-muted"
        aria-label={failed ? "Notifications unavailable" : `Notifications, ${total} pending`}>
        <Bell className="size-5" />
        {(failed || total > 0) && (
          <span className="absolute -right-1 top-0 min-w-4 rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground">
            {failed ? "!" : total}
          </span>
        )}
      </DialogTrigger>
      <DialogContent aria-label="Notifications" className="max-h-[80dvh] overflow-y-auto">
        <DialogTitle>Notifications</DialogTitle>
        {failed ? <p role="alert">Couldn’t refresh. <button className="underline" onClick={() => refresh(n => n + 1)}>Retry</button></p>
          : !data ? <p>Checking signups…</p> : !total && <p>No new signups.</p>}
        {data?.accounts.through && (
          <div className="flex items-center justify-between gap-3 border-b pb-4 text-sm">
            <strong>{data.accounts.total} new {data.accounts.total === 1 ? "account" : "accounts"}</strong>
            <button disabled={saving} className="underline" onClick={() => void acknowledge({ through: data.accounts.through! })}>Mark as read</button>
          </div>
        )}
        {!!data?.testers.length && (
          <section className="text-sm">
            <h3 className="font-semibold">Android testers ({data.testers.length})</h3>
            <p className="mt-1 text-muted-foreground">Add each email to the closed testing list in Google Play. Marking it added clears it for all admins and leaves Pro access unchanged.</p>
            <ul className="divide-y">
              {data.testers.map(({ email, at }) => (
                <li key={email} className="py-4">
                  <p className="break-all font-medium">{email}</p>
                  <time className="text-xs text-muted-foreground" dateTime={at}>{new Date(at).toLocaleString()}</time>
                  <div className="mt-3 flex gap-4">
                    <button className="underline" onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(email);
                        setMessage("Email copied.");
                      } catch {
                        setMessage("Select the email to copy it manually.");
                      }
                    }}>Copy email</button>
                    <button className="rounded-md bg-primary px-3 py-2 text-primary-foreground" disabled={saving}
                      onClick={() => void acknowledge({ email })}>Mark as added</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p role="status" className="sticky bottom-0 bg-background text-sm empty:hidden">{message}</p>
      </DialogContent>
    </Dialog>
  );
}

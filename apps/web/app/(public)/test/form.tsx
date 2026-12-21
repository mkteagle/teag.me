"use client";

import { useEffect, useRef, useState } from "react";
import { capture } from "@/lib/posthog";

function source() {
  const value = new URLSearchParams(location.search).get("utm_source");
  return value === "linkedin" || value === "facebook" ? value : "direct";
}

function track(event: string) {
  capture("android_test_" + event, { campaignSource: source() });
}

export function TesterSignupForm({
  initialSeats,
  capacity,
  groupUrl,
  playUrl,
}: {
  capacity: number;
  initialSeats: number | null;
  groupUrl?: string;
  playUrl?: string;
}) {
  const [seats, setSeats] = useState(initialSeats);
  const [status, setStatus] = useState<"ready" | "saving" | "saved">("ready");
  const [error, setError] = useState("");
  const started = useRef(false);
  const finished = useRef(false);

  useEffect(() => {
    track("visited");
    function leave() {
      if (!finished.current)
        track(started.current ? "form_abandoned" : "left_before_start");
    }
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, []);

  useEffect(() => {
    if (status !== "ready") return;
    let request: AbortController | undefined;

    async function refresh() {
      if (document.hidden || request) return;
      const controller = new AbortController();
      request = controller;
      try {
        const response = await fetch("/api/testers/signup", {
          cache: "no-store",
          signal: controller.signal,
        });
        const count = response.ok ? (await response.json()).seats : null;
        if (controller.signal.aborted) return;
        if (count === 0) {
          finished.current = true;
          track("full");
          window.location.replace("/test/closed");
        }
        setSeats(Number.isInteger(count) && count >= 0 ? count : null);
      } catch {
        if (!controller.signal.aborted) setSeats(null);
      } finally {
        request = undefined;
      }
    }

    if (initialSeats === null) void refresh();
    const timer = window.setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      request?.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [status, initialSeats]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!seats || status !== "ready") return;
    const email = new FormData(event.currentTarget).get("email");
    setStatus("saving");
    setError("");
    track("submit_attempted");
    try {
      const response = await fetch("/api/testers/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source: source(), committed: true }),
      });
      if (response.status === 409) {
        finished.current = true;
        track("full");
        window.location.replace("/test/closed");
        return;
      }
      if (!response.ok || !(await response.json()).ok) {
        throw new Error(
          response.status === 429
            ? "Too many attempts. Try again in an hour."
            : response.status === 400
              ? "Check your Google Play email address."
              : "Please try again.",
        );
      }
      finished.current = true;
      setStatus("saved");
      track("submitted");
    } catch (err) {
      setStatus("ready");
      track("failed");
      setError(
        err instanceof TypeError
          ? "Check your connection and try again."
          : err instanceof Error
            ? err.message
            : "Please try again.",
      );
    }
  }

  if (status === "saved")
    return (
      <section className="test-panel test-success" role="status">
        <h2>You’re on the list.</h2>
        {groupUrl && playUrl ? (
          <>
            <p>
              Use the same Google account for both steps. Wait for group
              approval before opening Google Play.
            </p>
            <a
              href={groupUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track("group_clicked")}
            >
              1. Request to join the tester group ↗
            </a>
            <a
              href={playUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track("play_clicked")}
            >
              2. Opt in on Google Play ↗
            </a>
          </>
        ) : (
          <p>
            Watch your inbox for an invitation. Open it on your Android phone,
            opt in and install teag.me Scanner from Google Play.
          </p>
        )}
        <p>
          Sign in with the same Google account for tester Pro access. Keep the
          app installed for 14 days. Try the daily QR challenge and leave
          private feedback on Google Play.
        </p>
      </section>
    );

  return (
    <form
      className="test-panel"
      onSubmit={submit}
      onChange={() => {
        if (!started.current) {
          started.current = true;
          track("started");
        }
      }}
    >
      <strong role="status">
        {seats === null
          ? "Checking availability… Retrying automatically."
          : `${seats} of ${capacity} Android tester spots left`}
      </strong>
      <h2>6 months of Pro for testers</h2>
      <p>
        Join the Android test and sign in to teag.me with the same Google
        account. Once we confirm you’re a tester, we’ll add six months of Pro to
        that account. No payment details or automatic renewal.
      </p>
      <label>
        Google Play email
        <input
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          inputMode="email"
          enterKeyHint="go"
          maxLength={254}
          placeholder="you@example.com"
          required
        />
      </label>
      <p className="test-pledge">
        By saving my spot, I agree to install teag.me Scanner from Google Play
        on my Android phone, stay opted in and installed for 14 days, and send
        feedback.
      </p>
      <button disabled={!seats || status === "saving"}>
        {status === "saving" ? "Saving…" : "Save my spot →"}
      </button>
      {error && <p role="alert">{error}</p>}
      <a href="/scanner/privacy">Privacy policy</a>
    </form>
  );
}

import { capture } from "./posthog";

// Only count a confirmed session after an explicit sign-in attempt in this tab.
// Keep email addresses, provider tokens and callback URLs out of analytics.
const key = "teag.sign-in-start";

export function trackSignIn(state: "started" | "failed" | "completed") {
  try {
    if (state === "started") {
      sessionStorage.setItem(key, String(Date.now()));
      return;
    }
    const started = Number(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
    const elapsed = Date.now() - started;
    if (state === "completed" && started > 0 && elapsed >= 0 && elapsed < 30 * 60_000) {
      capture("account_sign_in_completed");
    }
  } catch {
    // Storage restrictions must never interfere with authentication.
  }
}

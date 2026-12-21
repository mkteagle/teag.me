// Optional delivery channel. The admin inbox reads the committed records
// independently, so an unavailable mail service cannot lose a signup.
export async function notifyOwner(kind: "tester" | "account", email: string) {
  const { RESEND_API_KEY, OWNER_ALERT_EMAIL, OWNER_ALERT_FROM } = process.env;
  if (!RESEND_API_KEY || !OWNER_ALERT_EMAIL || !OWNER_ALERT_FROM) return;
  const tester = kind === "tester";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: OWNER_ALERT_FROM,
        to: [OWNER_ALERT_EMAIL],
        subject: tester ? "teag.me • New Android tester" : "teag.me • New account",
        text: tester
          ? `Add this address to the Google Play closed testing list:\n\n${email}\n\nThen open Notifications and mark it as added.\nhttps://teag.me/admin/dashboard`
          : `A new teag.me account was created with this address:\n\n${email}`,
      }),
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) console.error("Owner alert rejected", kind, response.status);
  } catch {
    console.error("Owner alert delivery failed", kind);
  }
}

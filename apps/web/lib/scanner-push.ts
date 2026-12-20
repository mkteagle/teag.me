import { importPKCS8, SignJWT } from "jose";
import type { Challenge } from "./android-challenge";

const project = "teag-scanner-android";
const tokenUrl = "https://oauth2.googleapis.com/token";

export async function sendChallenge(challenge: Challenge, validateOnly = false) {
  const credentials = JSON.parse(process.env.SCANNER_FCM_CREDENTIALS || "{}");
  if (credentials.project_id !== project || !credentials.private_key || !credentials.client_email) {
    throw new Error("Missing scanner credentials");
  }
  const key = await importPKCS8(credentials.private_key, "RS256");
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/firebase.messaging" })
    .setProtectedHeader({ alg: "RS256" })
    .setIssuer(credentials.client_email).setAudience(tokenUrl)
    .setIssuedAt().setExpirationTime("1h").sign(key);
  const auth = await fetch(tokenUrl, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  if (!auth.ok) throw new Error("Scanner authorization failed");
  const { access_token } = await auth.json();
  // Data-only messages let Android check the local opt-out before posting.
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${project}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      validate_only: validateOnly,
      message: {
        topic: "scanner-android-challenge",
        android: { priority: "high", ttl: "43200s", collapse_key: "daily-qr", restricted_package_name: "me.teag.scanner" },
        data: { ...challenge, kind: "challenge", issuedAt: String(Date.now()) },
      },
    }),
    cache: "no-store", signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`FCM rejected request (${response.status})`);
  return (await response.json()).name as string;
}

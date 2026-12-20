import { createHash } from "node:crypto";
import { and, eq, lte, ne } from "drizzle-orm";
import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from "jose";

import { getDb } from "@/lib/db";
import { playStoreEntitlements, subscriptions } from "@/lib/db/schema";

export const PLAY_STORE_PACKAGE = "me.teag.scanner";
export const PLAY_STORE_PRODUCT_ID = "me.teag.scanner.pro.monthly";
const MONTHLY_BASE_PLAN = "monthly";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const PUBLISHER_URL = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PLAY_STORE_PACKAGE}/purchases`;
const REPLACED = "SUBSCRIPTION_STATE_REPLACED";
const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
export const PLAY_STORE_ACTIVE_STATES = [
  "SUBSCRIPTION_STATE_ACTIVE",
  "SUBSCRIPTION_STATE_IN_GRACE_PERIOD",
  "SUBSCRIPTION_STATE_CANCELED",
];

type GoogleSubscription = {
  subscriptionState?: string;
  acknowledgementState?: string;
  linkedPurchaseToken?: string;
  canceledStateContext?: { replacementCancellation?: object };
  testPurchase?: object;
  externalAccountIdentifiers?: { obfuscatedExternalAccountId?: string };
  lineItems?: {
    productId?: string;
    expiryTime?: string;
    offerDetails?: { basePlanId?: string };
  }[];
};

export class PlayStoreRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function playStoreBillingEnabled() {
  return Boolean(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON &&
    process.env.GOOGLE_PLAY_RTDN_AUDIENCE && process.env.GOOGLE_PLAY_RTDN_SERVICE_ACCOUNT);
}

export function canUsePlayTestPurchase(userId: string) {
  return userId === process.env.GOOGLE_PLAY_TEST_USER_ID?.trim();
}

export function validPlayPurchaseToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9._~=-]{10,4096}$/.test(value);
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

let accessToken: { value: string; expiresAt: number } | undefined;

async function getAccessToken() {
  if (accessToken && accessToken.expiresAt > Date.now() + 60_000) return accessToken.value;

  const credentials = JSON.parse(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON ?? "{}") as {
    client_email?: string;
    private_key?: string;
  };
  if (!credentials.client_email || !credentials.private_key) {
    throw new Error("Google Play service account is unavailable");
  }

  const signingKey = await importPKCS8(credentials.private_key, "RS256");
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/androidpublisher" })
    .setProtectedHeader({ alg: "RS256" })
    .setIssuer(credentials.client_email)
    .setAudience(TOKEN_URL)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(signingKey);
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`Google OAuth failed (${response.status})`);

  const { access_token, expires_in } = await response.json() as { access_token: string; expires_in: number };
  accessToken = { value: access_token, expiresAt: Date.now() + expires_in * 1000 };
  return accessToken.value;
}

async function publisherRequest(path: string, method = "GET") {
  const bearer = await getAccessToken();
  return fetch(`${PUBLISHER_URL}/${path}`, {
    method,
    headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: method === "POST" ? "{}" : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
}

export async function updatePlayStoreEntitlement(token: string, expectedUserId?: string) {
  const verifiedAt = new Date();
  const encodedToken = encodeURIComponent(token);
  const response = await publisherRequest(`subscriptionsv2/tokens/${encodedToken}`);
  if ([400, 404, 410].includes(response.status)) {
    throw new PlayStoreRequestError("Google Play could not find this subscription.", 400);
  }
  if (!response.ok) throw new Error(`Google Play verification failed (${response.status})`);

  const purchase = await response.json() as GoogleSubscription;
  const line = purchase.lineItems?.find((item) =>
    item.productId === PLAY_STORE_PRODUCT_ID && item.offerDetails?.basePlanId === MONTHLY_BASE_PLAN
  );
  if (!line) throw new PlayStoreRequestError("This subscription does not match teag.me Pro.", 400);

  const accountToken = purchase.externalAccountIdentifiers?.obfuscatedExternalAccountId;
  const database = getDb();
  const [owner] = accountToken ? await database.select({ userId: subscriptions.userId })
    .from(subscriptions).where(eq(subscriptions.appStoreAccountToken, accountToken)) : [];
  if (!owner || (expectedUserId && owner.userId !== expectedUserId)) {
    throw new PlayStoreRequestError("This Google Play subscription belongs to a different teag.me account.", 403);
  }

  const testPurchase = Boolean(purchase.testPurchase);
  if (testPurchase && !canUsePlayTestPurchase(owner.userId)) {
    throw new PlayStoreRequestError("This account is not enabled for Google Play test purchases.", 403);
  }

  const tokenHash = hashToken(token);
  const status = purchase.canceledStateContext?.replacementCancellation
    ? REPLACED : purchase.subscriptionState ?? "SUBSCRIPTION_STATE_UNSPECIFIED";
  const expiry = Date.parse(line.expiryTime ?? "");
  const expiresAt = Number.isFinite(expiry) ? new Date(expiry) : null;
  const state = { status, expiresAt, testPurchase, verifiedAt };
  const { active, entitlement } = await database.transaction(async (tx) => {
    const [saved] = await tx.insert(playStoreEntitlements)
      .values({ tokenHash, userId: owner.userId, ...state })
      .onConflictDoUpdate({
        target: playStoreEntitlements.tokenHash,
        set: state,
        setWhere: and(
          eq(playStoreEntitlements.userId, owner.userId),
          lte(playStoreEntitlements.verifiedAt, verifiedAt),
          ne(playStoreEntitlements.status, REPLACED),
        ),
      })
      .returning();
    const entitlement = saved ?? (await tx.select().from(playStoreEntitlements)
      .where(eq(playStoreEntitlements.tokenHash, tokenHash)).limit(1))[0];
    if (entitlement?.userId !== owner.userId) {
      throw new PlayStoreRequestError("This Google Play subscription is already linked to another account.", 403);
    }

    const active = Boolean(entitlement.expiresAt && entitlement.expiresAt.getTime() > Date.now() &&
      PLAY_STORE_ACTIVE_STATES.includes(entitlement.status));
    if (active && purchase.linkedPurchaseToken && purchase.linkedPurchaseToken !== token && !testPurchase) {
      await tx.update(playStoreEntitlements).set({ status: REPLACED })
        .where(eq(playStoreEntitlements.tokenHash, hashToken(purchase.linkedPurchaseToken)));
    }
    return { active, entitlement };
  });
  if (active && purchase.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING") {
    const acknowledgement = await publisherRequest(
      `subscriptions/${PLAY_STORE_PRODUCT_ID}/tokens/${encodedToken}:acknowledge`,
      "POST",
    );
    // Another delivery may have acknowledged this same purchase.
    if (!acknowledgement.ok) {
      const latest = await publisherRequest(`subscriptionsv2/tokens/${encodedToken}`);
      if (!latest.ok || (await latest.json() as GoogleSubscription).acknowledgementState !== "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED") {
        throw new Error(`Google Play acknowledgement failed (${acknowledgement.status})`);
      }
    }
  }
  return { active, status: entitlement.status };
}

export async function verifyPlayPush(request: Request) {
  const token = /^Bearer (\S+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  const audience = process.env.GOOGLE_PLAY_RTDN_AUDIENCE;
  const email = process.env.GOOGLE_PLAY_RTDN_SERVICE_ACCOUNT;
  if (!token || !audience || !email) return false;
  try {
    const { payload } = await jwtVerify(token, googleKeys, {
      audience,
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat"],
    });
    return payload.email === email && payload.email_verified === true;
  } catch (error) {
    // Retry delivery when Google's key service is temporarily unavailable.
    if (!(error instanceof Error) || !("code" in error) ||
        ["ERR_JWKS_TIMEOUT", "ERR_JOSE_GENERIC", "ERR_JWKS_INVALID"].includes(String(error.code))) throw error;
    return false;
  }
}

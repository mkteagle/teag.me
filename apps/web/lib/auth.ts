import { notifyOwner } from "./owner-email";
import { betterAuth } from "better-auth";
import { signupAvatar } from "./avatars";
import { APIError, getOAuthState } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { passkey } from "@better-auth/passkey";
import { expo } from "@better-auth/expo";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { deleteFromR2 } from "@/lib/r2-storage";
import {
  getAppleClientSecret,
  isAppleAuthConfigured,
  revokeAppleUserToken,
} from "@/lib/apple-client-secret";
import {
  accounts,
  passkeys,
  qrCodes,
  scans,
  sessions,
  users,
  verifications,
} from "@/lib/db/schema";

function getBaseUrl() {
  return (
    process.env.BETTER_AUTH_URL ??
    process.env.NEXT_PUBLIC_BASE_URL ??
    "http://localhost:3000"
  );
}

function getSecret() {
  return (
    process.env.BETTER_AUTH_SECRET ??
    process.env.AUTH_SECRET ??
    "dev-only-better-auth-secret-change-me"
  );
}

function getSocialProviders() {
  const providers: Record<string, unknown> = {};

  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    providers.google = {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      prompt: "select_account",
    };
  }

  if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
    providers.github = {
      clientId: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
    };
  }

  if (isAppleAuthConfigured()) {
    providers.apple = async () => ({
      clientId: process.env.APPLE_CLIENT_ID!.trim(),
      clientSecret: await getAppleClientSecret(),
      audience: [
        process.env.APPLE_CLIENT_ID?.trim(),
        process.env.APPLE_BUNDLE_ID?.trim() ?? "me.teag.scanner",
      ].filter(Boolean) as string[],
    });
  }

  return providers;
}

export const auth = betterAuth({
  baseURL: getBaseUrl(),
  secret: getSecret(),
  database: drizzleAdapter(getDb(), {
    provider: "pg",
    schema: {
      user: users,
      session: sessions,
      account: accounts,
      verification: verifications,
      passkey: passkeys,
      qrCodes,
      scans,
    },
  }),
  trustedOrigins: [
    "https://appleid.apple.com",
    "teagme-scanner://",
    "teagme-scanner://*",
    ...(process.env.NODE_ENV === "development"
      ? ["exp://*", "exp://**", "http://localhost:*", "http://127.0.0.1:*"]
      : []),
  ],
  databaseHooks: {
    user: {
      create: {
        async after(user) {
          await notifyOwner("account", user.email);
        },
        async before(user, context) {
          const state = context ? await getOAuthState() : null;
          return { data: { ...user, image: signupAvatar(state?.portraitPreference, user.image) } };
        },
      },
    },
  },
  plugins: [
    expo(),
    passkey({
      rpID: new URL(getBaseUrl()).hostname, // "teag.me" in prod, "localhost" in dev
      rpName: "teag.me",
      origin: getBaseUrl(), // full origin the passkey is bound to
    }),
    // nextCookies() must stay last.
    nextCookies(),
  ],
  trustedProviders: ["google", "apple", "github"],
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  account: {
    accountLinking: {
      enabled: true,
    },
  },
  user: {
    deleteUser: {
      enabled: true,
      beforeDelete: async (user) => {
        const db = getDb();
        const [appleAccounts, ownedCodes] = await Promise.all([
          db
            .select({ refreshToken: accounts.refreshToken, accessToken: accounts.accessToken })
            .from(accounts)
            .where(and(eq(accounts.userId, user.id), eq(accounts.providerId, "apple"))),
          db
            .select({ id: qrCodes.id, logoUrl: qrCodes.logoUrl })
            .from(qrCodes)
            .where(eq(qrCodes.userId, user.id)),
        ]);

        try {
          await Promise.all(appleAccounts.map(({ refreshToken, accessToken }) => {
            if (refreshToken) return revokeAppleUserToken(refreshToken, "refresh_token");
            if (accessToken) return revokeAppleUserToken(accessToken, "access_token");
          }));
        } catch (error) {
          console.error("Unable to revoke Sign in with Apple access during account deletion", error);
          throw new APIError("SERVICE_UNAVAILABLE", {
            message: "We couldn’t disconnect Sign in with Apple. Please try deleting your account again.",
          });
        }

        await deleteFromR2(
          ownedCodes.flatMap((code) => [
            `qr-codes/${code.id}.jpg`,
            ...(code.logoUrl ? [`logos/${code.id}-logo.png`] : []),
          ])
        );
      },
    },
    additionalFields: {
      role: {
        type: "string",
        required: false,
        input: false,
      },
    },
  },
  socialProviders: getSocialProviders(),
});

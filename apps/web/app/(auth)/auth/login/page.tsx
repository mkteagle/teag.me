import { redirect } from "next/navigation";
import { LoginPageClient } from "@/components/auth/login-page-client";
import { isAppleAuthConfigured } from "@/lib/apple-client-secret";
import { getCurrentUser } from "@/lib/auth-session";

export const metadata = { title: "Sign in | teag.me" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackURL?: string | string[] }>;
}) {
  const requestedCallback = (await searchParams).callbackURL;
  const callbackURL =
    typeof requestedCallback === "string" &&
    requestedCallback.startsWith("/") &&
    !requestedCallback.startsWith("//") &&
    !/[\\\x00-\x1f]/.test(requestedCallback) &&
    !/^\/auth\/login\/?(?:[?#]|$)/.test(requestedCallback)
      ? requestedCallback
      : "/dashboard";

  if (await getCurrentUser()) {
    redirect(callbackURL);
  }

  const providers = [
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? "google"
      : null,
    process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
      ? "github"
      : null,
    isAppleAuthConfigured() ? "apple" : null,
  ].filter((provider): provider is "google" | "github" | "apple" =>
    Boolean(provider)
  );

  return <LoginPageClient providers={providers} callbackURL={callbackURL} />;
}

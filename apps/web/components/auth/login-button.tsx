"use client";

import { useState } from "react";
import { Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { trackSignIn } from "@/lib/sign-in-tracking";
import { capture } from "@/lib/posthog";

type Provider = "google" | "github" | "apple";

const PROVIDER_LABELS: Record<Provider, string> = {
  google: "Continue with Google",
  github: "Continue with GitHub",
  apple: "Continue with Apple",
};

const PROVIDER_CLASSES: Record<Provider, string> = {
  google: "bg-white text-gray-900 hover:bg-gray-100",
  github: "bg-[#171515] text-white hover:bg-black",
  apple: "bg-black text-white hover:bg-gray-900",
};

export default function LoginButton({
  providers,
  callbackURL = "/dashboard",
}: {
  providers: Provider[];
  callbackURL?: string;
}) {
  const [portraitPreference, setPortraitPreference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loadingProvider, setLoadingProvider] = useState<Provider | null>(null);
  const [passkeyLoading, setPasskeyLoading] = useState(false);

  const handlePasskey = async () => {
    trackSignIn("started");
    capture("account_sign_in_started", { method: "passkey" });
    try {
      setError(null);
      setPasskeyLoading(true);
      const res = await authClient.signIn.passkey();
      if (res?.error) {
        trackSignIn("failed");
        capture("account_sign_in_failed", { method: "passkey" });
        setError(res.error.message || "No passkey found for this device.");
        setPasskeyLoading(false);
        return;
      }
      window.location.href = callbackURL;
    } catch (passkeyError) {
      trackSignIn("failed");
      capture("account_sign_in_failed", { method: "passkey" });
      console.error("Passkey sign-in failed:", passkeyError);
      setError(
        passkeyError instanceof Error
          ? passkeyError.message
          : "Passkey sign-in failed"
      );
      setPasskeyLoading(false);
    }
  };

  const handleLogin = async (provider: Provider) => {
    trackSignIn("started");
    capture("account_sign_in_started", { method: provider });
    try {
      setError(null);
      setLoadingProvider(provider);
      const result = await authClient.signIn.social({
        provider,
        callbackURL,
        additionalData: portraitPreference ? { portraitPreference } : undefined,
      });
      if (result.error) {
        trackSignIn("failed");
        capture("account_sign_in_failed", { method: provider });
        setError(result.error.message || "Sign-in failed. Please try again.");
        setLoadingProvider(null);
      }
    } catch (loginError) {
      trackSignIn("failed");
      capture("account_sign_in_failed", { method: provider });
      console.error("Login failed:", loginError);
      setError(
        loginError instanceof Error ? loginError.message : "Failed to login"
      );
      setLoadingProvider(null);
    }
  };

  if (providers.length === 0) {
    return (
      <div className="space-y-3 text-center">
        <p className="text-sm text-muted-foreground">
          Social sign-in is not configured yet.
        </p>
        <p className="text-xs text-muted-foreground">
          Add provider credentials for Google, GitHub, or Apple in `.env.local`
          to enable login.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <label className="block space-y-1 text-sm font-medium">
        <span>Avatar for new accounts</span>
        <select className="block h-11 w-full rounded-lg border bg-background px-3 text-foreground"
          disabled={loadingProvider !== null || passkeyLoading}
          value={portraitPreference} onChange={(event) => setPortraitPreference(event.target.value)}>
          <option value="">Profile photo or random portrait</option>
          <option value="woman">Portrait of a woman</option>
          <option value="man">Portrait of a man</option>
        </select>
      </label>
      {providers.map((provider) => (
        <Button
          key={provider}
          onClick={() => handleLogin(provider)}
          className={`w-full flex items-center justify-center gap-2 ${PROVIDER_CLASSES[provider]}`}
          disabled={loadingProvider !== null || passkeyLoading}
        >
          {loadingProvider === provider
            ? "Redirecting..."
            : PROVIDER_LABELS[provider]}
        </Button>
      ))}

      <div className="flex items-center gap-3 py-1">
        <span className="h-px flex-1 bg-black/10" />
        <span className="text-xs uppercase tracking-wider text-muted-foreground">
          or
        </span>
        <span className="h-px flex-1 bg-black/10" />
      </div>

      <Button
        variant="outline"
        onClick={handlePasskey}
        disabled={loadingProvider !== null || passkeyLoading}
        className="w-full flex items-center justify-center gap-2"
      >
        <Fingerprint className="h-4 w-4" />
        {passkeyLoading ? "Waiting for passkey…" : "Sign in with a passkey"}
      </Button>

      {error && <p className="text-red-500 text-sm text-center">{error}</p>}
    </div>
  );
}

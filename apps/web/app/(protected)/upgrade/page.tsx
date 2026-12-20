"use client";

import { useState, useEffect } from "react";
import { Check, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { capture } from "@/lib/posthog";
import { PLAN_LIMITS } from "@/lib/plans";

const freeFeatures = [
  "10 active dynamic QR codes",
  "Unlimited static QR generation",
  "1 link page",
  `${PLAN_LIMITS.FREE.maxScansPerMonth.toLocaleString("en-US")} tracked scans per month`,
  `${PLAN_LIMITS.FREE.analyticsRetentionDays} days of analytics history`,
  "Basic scan, country, and device insights",
  "Ad-supported access",
];

const proFeatures = [
  "Unlimited active dynamic QR codes",
  "Unlimited link pages",
  `${PLAN_LIMITS.PRO.maxScansPerMonth.toLocaleString("en-US")} tracked scans per month`,
  "Unlimited analytics history",
  "Custom QR code logos",
  "Ad-free browsing when signed in",
];

export default function UpgradePage() {
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<string | null>(null);
  const [billingSource, setBillingSource] = useState<"stripe" | "app_store" | "play_store" | null>(null);
  const [usage, setUsage] = useState<{
    activeQrCodes: { current: number; limit: number };
    scansThisMonth: { current: number; limit: number };
  } | null>(null);

  useEffect(() => {
    fetch("/api/plan")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data?.usage?.activeQrCodes || !data?.usage?.scansThisMonth) {
          throw new Error("Unable to load plan details.");
        }
        return data;
      })
      .then((data) => {
        setPlan(data.plan);
        setBillingSource(data.billingSource ?? null);
        setUsage(data.usage);
      })
      .catch(console.error);
  }, []);

  const handleUpgrade = async () => {
    capture("pro_purchase_started", { source: "upgrade_page" });
    setLoading(true);
    try {
      const res = await fetch("/api/stripe/checkout", { method: "POST" });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (error) {
      capture("pro_purchase_failed", { source: "upgrade_page" });
      console.error("Checkout error:", error);
      setLoading(false);
    }
  };

  const handleManage = async () => {
    if (billingSource === "app_store") {
      window.location.href = "https://apps.apple.com/account/subscriptions";
      return;
    }
    if (billingSource === "play_store") {
      window.location.href = "https://play.google.com/store/account/subscriptions?sku=me.teag.scanner.pro.monthly&package=me.teag.scanner";
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (error) {
      console.error("Portal error:", error);
      setLoading(false);
    }
  };

  return (
    <div className="full-bleed space-y-8 py-8 sm:py-12">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">
          {plan === "PRO" ? "Manage your plan" : "Upgrade to Pro"}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {plan === "PRO"
            ? "You're on the Pro plan. Manage your subscription below."
            : "Create more codes and link pages, upload QR code logos, and keep your analytics history."}
        </p>
      </div>

      {usage && (
        <div className="grid gap-4 sm:grid-cols-2">
          <UsageMeter
            label="Active QR codes"
            current={usage.activeQrCodes.current}
            limit={usage.activeQrCodes.limit}
          />
          <UsageMeter
            label="Scans this month"
            current={usage.scansThisMonth.current}
            limit={usage.scansThisMonth.limit}
          />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border bg-card p-8">
          <h3 className="text-xl font-semibold">Free</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Where you are now
          </p>
          <div className="mt-2 text-3xl font-semibold">$0</div>
          <ul className="mt-6 space-y-3">
            {freeFeatures.map((f) => (
              <li key={f} className="flex items-start gap-3 text-sm">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-primary/30 bg-card p-8 ring-1 ring-primary/10">
          <div className="flex items-center gap-2">
            <h3 className="text-xl font-semibold">Pro</h3>
            <Zap className="h-4 w-4 text-accent" />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            For serious campaigns
          </p>
          <div className="mt-2">
            <span className="text-3xl font-semibold">$2.99</span>
            <span className="text-muted-foreground">/month</span>
          </div>
          <ul className="mt-6 space-y-3">
            {proFeatures.map((f) => (
              <li key={f} className="flex items-start gap-3 text-sm">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <div className="mt-8">
            {plan === "PRO" && !billingSource ? (
              <p>Pro is active. No subscription to manage.</p>
            ) : plan === "PRO" ? (
              <Button
                className="w-full"
                variant="secondary"
                onClick={handleManage}
                disabled={loading}
              >
                {loading ? "Loading..." : billingSource === "app_store" ? "Manage in App Store" : billingSource === "play_store" ? "Manage in Google Play" : "Manage subscription"}
              </Button>
            ) : (
              <Button
                className="w-full"
                onClick={handleUpgrade}
                disabled={loading}
              >
                {loading ? "Redirecting to checkout..." : "Upgrade to Pro"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function UsageMeter({
  label,
  current,
  limit,
}: {
  label: string;
  current: number;
  limit: number;
}) {
  const unlimited = limit === -1;
  const pct = unlimited ? 0 : Math.min((current / limit) * 100, 100);
  const isAtLimit = !unlimited && current >= limit;

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className={isAtLimit ? "font-medium text-destructive" : ""}>
          {unlimited ? `${current.toLocaleString()} · Unlimited` : `${current.toLocaleString()} / ${limit.toLocaleString()}`}
        </span>
      </div>
      <div className="mt-2 h-2 rounded-full bg-secondary">
        <div
          className={`h-2 rounded-full transition-all ${
            isAtLimit ? "bg-destructive" : "bg-primary"
          }`}
          style={{ width: unlimited ? "100%" : `${pct}%` }}
        />
      </div>
    </div>
  );
}

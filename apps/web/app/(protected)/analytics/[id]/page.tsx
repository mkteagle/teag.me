"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InteractionHistory } from "@/components/analytics/interaction-history";
import { LocationMap } from "@/components/analytics/location-map";
import { LineChart } from "@/components/analytics/line-chart";
import { Button } from "@/components/ui/button";
import { capture } from "@/lib/posthog";
import type { Analytics } from "@/types/analytics";

export default function AnalyticsPage() {
  const params = useParams();
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch(`/api/analytics/${params.id}`);
        if (!response.ok) {
          throw new Error("Failed to fetch analytics data");
        }

        const data = await response.json();
        setAnalytics(data);

      } catch (error) {
        console.error("Error fetching analytics:", error);
        setError(
          error instanceof Error ? error.message : "Failed to load analytics"
        );
      } finally {
        setLoading(false);
      }
    };

    if (params.id) {
      fetchAnalytics();
    }
  }, [params.id]);

  if (loading) {
    return (
      <div className="container mx-auto p-8 space-y-8">
        <div className="grid gap-8">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="hover-lift glassmorphism">
              <CardContent className="h-[300px] p-6 space-y-4">
                <div className="h-6 w-1/3 rounded bg-muted animate-pulse" />
                <div className="h-4 w-2/3 rounded bg-muted animate-pulse" />
                <div className="flex-1 h-48 rounded-lg bg-muted animate-pulse" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="container mx-auto p-8">
        <Card className="hover-lift glassmorphism">
          <CardContent className="flex items-center justify-center h-96">
            <div className="text-center space-y-4">
              <p className="text-destructive text-lg">
                {error || "Failed to load analytics"}
              </p>
              <p className="text-muted-foreground">
                Please try again later or contact support if the problem
                persists.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { locations } = analytics;
  const hasLimitedHistory = analytics.retentionDays > 0;

  return (
    <div className="container mx-auto p-8 space-y-8">
      {hasLimitedHistory && (
        <section aria-label="Analytics history limit" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">
            Free shows the last {analytics.retentionDays} days of analytics. Pro gives you access to your full recorded history.
          </p>
          <Button variant="outline" size="sm" asChild>
            <Link href="/upgrade" onClick={() => capture("upgrade_clicked", { source: "analytics_history" })}>Upgrade to Pro</Link>
          </Button>
        </section>
      )}
      {/* QR Code Overview */}
      <Card className="hover-lift glassmorphism">
        <CardHeader>
          <CardTitle className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
            QR Code Overview
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div className="p-4 rounded-lg bg-muted/20">
            <div className="text-sm text-muted-foreground">{hasLimitedHistory ? `Scans in the last ${analytics.retentionDays} days` : "Total Scans"}</div>
            <div className="text-2xl font-bold">{analytics.scans.length}</div>
          </div>
          <div className="p-4 rounded-lg bg-muted/20">
            <div className="text-sm text-muted-foreground">
              Unique Locations
            </div>
            <div className="text-2xl font-bold">{locations.length}</div>
          </div>
          <div className="p-4 rounded-lg bg-muted/20">
            <div className="text-sm text-muted-foreground">Created</div>
            <div className="text-2xl font-bold">
              {new Date(analytics.createdAt).toLocaleDateString()}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Activity Chart */}
      <Card className="hover-lift glassmorphism">
        <CardHeader>
          <CardTitle className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
            Scan Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          <LineChart data={analytics.scans} />
        </CardContent>
      </Card>

      {/* Location Map */}
      <LocationMap locations={locations} />

      {/* Scan History */}
      <InteractionHistory interactions={analytics.scans} />
      {analytics.automated?.length > 0 && (
        <details className="space-y-3">
          <summary className="cursor-pointer font-semibold">
            Bots and link previews ({analytics.automated.length}) · excluded from totals
          </summary>
          <InteractionHistory interactions={analytics.automated} automated />
        </details>
      )}
    </div>
  );
}

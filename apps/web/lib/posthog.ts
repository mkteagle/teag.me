"use client";

import posthog from "posthog-js";

import { posthogKey } from "./posthog-config";
export { posthogKey };

export function getPostHog() {
  if (!posthogKey || typeof window === "undefined") return null;
  return posthog;
}

export function capture(event: string, properties?: Record<string, string | number | boolean | null>) {
  getPostHog()?.capture(event, properties);
}

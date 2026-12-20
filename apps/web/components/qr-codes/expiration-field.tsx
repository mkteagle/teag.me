"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function localDeadline(value: Date | string | null) {
  if (!value) return null;
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function expirationISO(value: string | null) {
  if (value === null) return null;
  const date = new Date(value);
  if (!(date.getTime() > Date.now()) || localDeadline(date) !== value) {
    throw new Error("Choose a valid local date and time in the future.");
  }
  return date.toISOString();
}

// null is off. An empty string is on and still needs a date before submission.
export function ExpirationField({ value, onChange }: {
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const enabled = value !== null;
  return (
    <div className="space-y-3">
      <Label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
        Set expiration
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="text-sm text-muted-foreground">{enabled ? "On" : "Off"}</span>
          <input
            type="checkbox"
            role="switch"
            className="peer sr-only"
            checked={enabled}
            onChange={(event) => onChange(event.target.checked ? "" : null)}
          />
          <span aria-hidden="true" className="flex h-6 w-11 items-center rounded-full bg-muted-foreground p-0.5 transition-colors peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2">
            <span className={`size-5 rounded-full bg-background shadow-sm transition-transform ${enabled ? "translate-x-5" : ""}`} />
          </span>
        </span>
      </Label>
      {enabled && (
        <div className="space-y-2">
          <Label htmlFor="expiresAt">Expiration date and time (local)</Label>
          <Input id="expiresAt" type="datetime-local" required value={value}
            onChange={(event) => onChange(event.target.value)} aria-describedby="expiration-hint" />
          <p id="expiration-hint" className="text-sm text-muted-foreground">
            The link stops working at this time. The code, logo and scan history are then permanently deleted. The short path stays reserved.
          </p>
        </div>
      )}
    </div>
  );
}

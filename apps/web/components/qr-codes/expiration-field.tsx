"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function localDeadline(value: Date | string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function expirationISO(value: string) {
  if (!value) return null;
  const date = new Date(value);
  if (!(date.getTime() > Date.now()) || localDeadline(date) !== value) {
    throw new Error("Choose a valid local date and time in the future.");
  }
  return date.toISOString();
}

export function ExpirationField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor="expiresAt">Expires at (optional)</Label>
        {value && <button type="button" className="text-sm underline" onClick={() => onChange("")}>Clear</button>}
      </div>
      <Input id="expiresAt" type="datetime-local" value={value} onChange={(event) => onChange(event.target.value)}
        aria-describedby="expiration-hint" />
      <p id="expiration-hint" className="text-sm text-muted-foreground">
        {value ? "At this local time the link stops working. The code, logo and scan history are then permanently deleted. The short path stays reserved."
          : "Leave blank to keep this code active indefinitely."}
      </p>
    </div>
  );
}

import { createHash } from "node:crypto";
import { gt, isNull, or, sql } from "drizzle-orm";
import { qrCodes } from "./db/schema";

export const unexpired = or(isNull(qrCodes.expiresAt), gt(qrCodes.expiresAt, sql`clock_timestamp()`));

export function pathDigest(id: string) {
  return createHash("sha256").update(id).digest("hex");
}

// Missing means preserve the current deadline on PATCH. Null clears it.
export function parseExpiration(value: unknown) {
  if (value === null || value === undefined) return value;
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)) return false;
  const date = new Date(value);
  const canonical = value.includes(".") ? value : value.replace("Z", ".000Z");
  if (!(date.getTime() > Date.now()) || date.toISOString() !== canonical) return false;
  return date;
}

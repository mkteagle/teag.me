-- The migration merge left some databases past 0007 without this table.
CREATE TABLE IF NOT EXISTS "play_store_entitlement" (
  "tokenHash" text PRIMARY KEY NOT NULL,
  "userId" text NOT NULL,
  "status" text NOT NULL,
  "expiresAt" timestamp with time zone,
  "testPurchase" boolean NOT NULL,
  "verifiedAt" timestamp with time zone NOT NULL,
  CONSTRAINT "play_store_entitlement_userId_User_id_fk"
    FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "play_store_entitlement_user_idx"
  ON "play_store_entitlement" USING btree ("userId");

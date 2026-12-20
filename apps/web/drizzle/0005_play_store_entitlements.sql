CREATE TABLE "play_store_entitlement" (
	"tokenHash" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"status" text NOT NULL,
	"expiresAt" timestamp with time zone,
	"testPurchase" boolean NOT NULL,
	"verifiedAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "play_store_entitlement" ADD CONSTRAINT "play_store_entitlement_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "play_store_entitlement_user_idx" ON "play_store_entitlement" USING btree ("userId");
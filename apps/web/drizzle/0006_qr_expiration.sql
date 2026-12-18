CREATE TABLE "RetiredQrPath" (
	"digest" text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE "QRCode" ADD COLUMN "expiresAt" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "QRCode_expiresAt_idx" ON "QRCode" USING btree ("expiresAt");
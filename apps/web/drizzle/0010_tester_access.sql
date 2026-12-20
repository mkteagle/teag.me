ALTER TABLE "TesterSignup" ADD COLUMN "approvedUserId" text;--> statement-breakpoint
ALTER TABLE "TesterSignup" ADD COLUMN "proUntil" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "TesterSignup" ADD CONSTRAINT "TesterSignup_approvedUserId_unique" UNIQUE("approvedUserId");
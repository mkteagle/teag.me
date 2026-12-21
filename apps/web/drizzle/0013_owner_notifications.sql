CREATE TABLE "AdminInbox" (
	"userId" text PRIMARY KEY NOT NULL,
	"signupsSeenAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "TesterSignup" ADD COLUMN "listedAt" timestamp with time zone;--> statement-breakpoint
INSERT INTO "AdminInbox" ("userId", "signupsSeenAt") SELECT id, now() FROM "User" WHERE role = 'ADMIN';

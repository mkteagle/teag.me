CREATE TABLE "TesterSignup" (
	"email" text PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"committedAt" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "PerformanceSample" (
	"id" text PRIMARY KEY NOT NULL,
	"recordedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"environment" text NOT NULL,
	"route" text NOT NULL,
	"metric" text NOT NULL,
	"value" double precision NOT NULL,
	"method" text,
	"status" integer
);
--> statement-breakpoint
CREATE INDEX "performance_sample_time" ON "PerformanceSample" USING btree ("recordedAt");
-- Phase 3: watches, alerts, settings, and digests belong to one user.
-- Existing accounts keep what they saw before: they watch the active
-- competitors (up to 10) and get a copy of the old shared settings and alerts.
CREATE TABLE "user_watches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"competitor_id" uuid NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_watches" ADD CONSTRAINT "user_watches_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "user_watches" ADD CONSTRAINT "user_watches_competitor_id_competitors_id_fk" FOREIGN KEY ("competitor_id") REFERENCES "public"."competitors"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "user_watches_user_id_competitor_id_idx" ON "user_watches" USING btree ("user_id","competitor_id");
--> statement-breakpoint
INSERT INTO "user_watches" ("user_id", "competitor_id")
SELECT u.id, c.id
FROM "users" u
CROSS JOIN LATERAL (
	SELECT id FROM "competitors" WHERE active = true ORDER BY created_at LIMIT 10
) c;
--> statement-breakpoint
ALTER TABLE "app_settings" ADD COLUMN "user_id" uuid;
--> statement-breakpoint
DROP INDEX IF EXISTS "app_settings_industry_id_idx";
--> statement-breakpoint
INSERT INTO "app_settings" ("user_id", "industry_id", "score_threshold", "cron_notes", "quiet_hours_start", "quiet_hours_end")
SELECT u.id, s.industry_id, s.score_threshold, s.cron_notes, s.quiet_hours_start, s.quiet_hours_end
FROM "users" u
CROSS JOIN (SELECT * FROM "app_settings" WHERE user_id IS NULL ORDER BY updated_at LIMIT 1) s;
--> statement-breakpoint
DELETE FROM "app_settings" WHERE "user_id" IS NULL;
--> statement-breakpoint
ALTER TABLE "app_settings" ALTER COLUMN "user_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "app_settings" ADD CONSTRAINT "app_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "app_settings_user_id_idx" ON "app_settings" USING btree ("user_id");
--> statement-breakpoint
ALTER TABLE "alerts" DROP CONSTRAINT IF EXISTS "alerts_signal_id_unique";
--> statement-breakpoint
ALTER TABLE "alerts" ADD COLUMN "user_id" uuid;
--> statement-breakpoint
INSERT INTO "alerts" ("user_id", "signal_id", "status", "notified_at", "created_at")
SELECT u.id, a.signal_id, a.status, a.notified_at, a.created_at
FROM "users" u
CROSS JOIN (SELECT * FROM "alerts" WHERE user_id IS NULL) a;
--> statement-breakpoint
DELETE FROM "alerts" WHERE "user_id" IS NULL;
--> statement-breakpoint
ALTER TABLE "alerts" ALTER COLUMN "user_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
DROP INDEX IF EXISTS "alerts_status_created_at_idx";
--> statement-breakpoint
CREATE UNIQUE INDEX "alerts_user_id_signal_id_idx" ON "alerts" USING btree ("user_id","signal_id");
--> statement-breakpoint
CREATE INDEX "alerts_user_id_status_idx" ON "alerts" USING btree ("user_id","status");
--> statement-breakpoint
-- Old digests were shared. They can be made again from the Digests page.
DELETE FROM "digests";
--> statement-breakpoint
ALTER TABLE "digests" ADD COLUMN "user_id" uuid NOT NULL;
--> statement-breakpoint
ALTER TABLE "digests" ADD CONSTRAINT "digests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;

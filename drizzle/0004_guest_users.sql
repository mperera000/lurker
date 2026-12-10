-- "Try it" guests: real accounts with no password. Deleted after 7 days.
ALTER TABLE "users" ADD COLUMN "is_guest" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
CREATE INDEX "users_is_guest_created_at_idx" ON "users" USING btree ("is_guest","created_at");

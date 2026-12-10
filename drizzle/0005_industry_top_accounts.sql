-- Top accounts per industry, saved once so later visitors do not pay for Grok.
CREATE TABLE "industry_top_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"industry_id" uuid NOT NULL,
	"competitor_id" uuid NOT NULL,
	"rank" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "industry_top_accounts" ADD CONSTRAINT "industry_top_accounts_industry_id_industries_id_fk" FOREIGN KEY ("industry_id") REFERENCES "public"."industries"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "industry_top_accounts" ADD CONSTRAINT "industry_top_accounts_competitor_id_competitors_id_fk" FOREIGN KEY ("competitor_id") REFERENCES "public"."competitors"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "industry_top_accounts_industry_id_competitor_id_idx" ON "industry_top_accounts" USING btree ("industry_id","competitor_id");
--> statement-breakpoint
-- One row per paid Grok lookup, to cap each user's daily spend.
CREATE TABLE "paid_lookups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "paid_lookups" ADD CONSTRAINT "paid_lookups_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "paid_lookups_user_id_created_at_idx" ON "paid_lookups" USING btree ("user_id","created_at");
--> statement-breakpoint
CREATE INDEX "competitors_lower_name_idx" ON "competitors" USING btree (lower("name") text_pattern_ops);
--> statement-breakpoint
CREATE INDEX "competitors_lower_x_username_idx" ON "competitors" USING btree (lower("x_username") text_pattern_ops);

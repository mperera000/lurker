import { relations } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const signalLabelEnum = pgEnum("signal_label", [
  "launch",
  "feature",
  "noise",
]);

export const alertStatusEnum = pgEnum("alert_status", [
  "new",
  "seen",
  "dismissed",
]);

export const industries = pgTable("industries", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const competitors = pgTable(
  "competitors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    industryId: uuid("industry_id")
      .notNull()
      .references(() => industries.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    xUsername: text("x_username").notNull().unique(),
    xUserId: text("x_user_id"),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("competitors_industry_id_active_idx").on(
      table.industryId,
      table.active,
    ),
  ],
);

export const watchKeywords = pgTable("watch_keywords", {
  id: uuid("id").defaultRandom().primaryKey(),
  industryId: uuid("industry_id")
    .notNull()
    .references(() => industries.id, { onDelete: "cascade" }),
  phrase: text("phrase").notNull(),
  weight: doublePrecision("weight").default(1).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const rawPosts = pgTable(
  "raw_posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    xPostId: text("x_post_id").notNull().unique(),
    competitorId: uuid("competitor_id").references(() => competitors.id, {
      onDelete: "set null",
    }),
    text: text("text").notNull(),
    url: text("url").notNull(),
    authorUsername: text("author_username").notNull(),
    postedAt: timestamp("posted_at", { withTimezone: true }).notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    rawJson: jsonb("raw_json")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
  },
  (table) => [index("raw_posts_posted_at_idx").on(table.postedAt)],
);

export const signals = pgTable("signals", {
  id: uuid("id").defaultRandom().primaryKey(),
  rawPostId: uuid("raw_post_id")
    .notNull()
    .unique()
    .references(() => rawPosts.id, { onDelete: "cascade" }),
  score: doublePrecision("score").notNull(),
  label: signalLabelEnum("label").notNull(),
  summary: text("summary").notNull(),
  rationale: text("rationale").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const alerts = pgTable(
  "alerts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    signalId: uuid("signal_id")
      .notNull()
      .references(() => signals.id, { onDelete: "cascade" }),
    status: alertStatusEnum("status").default("new").notNull(),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("alerts_user_id_signal_id_idx").on(table.userId, table.signalId),
    index("alerts_user_id_status_idx").on(table.userId, table.status),
  ],
);

export const digests = pgTable("digests", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  industryId: uuid("industry_id")
    .notNull()
    .references(() => industries.id, { onDelete: "cascade" }),
  periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
  periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
  bodyMd: text("body_md").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const appSettings = pgTable(
  "app_settings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    industryId: uuid("industry_id")
      .notNull()
      .references(() => industries.id, { onDelete: "cascade" }),
    scoreThreshold: doublePrecision("score_threshold").default(0.65).notNull(),
    cronNotes: text("cron_notes").default("").notNull(),
    quietHoursStart: text("quiet_hours_start"),
    quietHoursEnd: text("quiet_hours_end"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("app_settings_user_id_idx").on(table.userId)],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    displayName: text("display_name").notNull(),
    isGuest: boolean("is_guest").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("users_is_guest_created_at_idx").on(table.isGuest, table.createdAt),
  ],
);

export const userWatches = pgTable(
  "user_watches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    competitorId: uuid("competitor_id")
      .notNull()
      .references(() => competitors.id, { onDelete: "cascade" }),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("user_watches_user_id_competitor_id_idx").on(
      table.userId,
      table.competitorId,
    ),
  ],
);

export const industryTopAccounts = pgTable(
  "industry_top_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    industryId: uuid("industry_id")
      .notNull()
      .references(() => industries.id, { onDelete: "cascade" }),
    competitorId: uuid("competitor_id")
      .notNull()
      .references(() => competitors.id, { onDelete: "cascade" }),
    rank: integer("rank").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("industry_top_accounts_industry_id_competitor_id_idx").on(
      table.industryId,
      table.competitorId,
    ),
  ],
);

export const paidLookups = pgTable(
  "paid_lookups",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("paid_lookups_user_id_created_at_idx").on(
      table.userId,
      table.createdAt,
    ),
  ],
);

export const industriesRelations = relations(industries, ({ many }) => ({
  competitors: many(competitors),
  keywords: many(watchKeywords),
  digests: many(digests),
}));

export const competitorsRelations = relations(competitors, ({ one, many }) => ({
  industry: one(industries, {
    fields: [competitors.industryId],
    references: [industries.id],
  }),
  posts: many(rawPosts),
}));

export const watchKeywordsRelations = relations(watchKeywords, ({ one }) => ({
  industry: one(industries, {
    fields: [watchKeywords.industryId],
    references: [industries.id],
  }),
}));

export const rawPostsRelations = relations(rawPosts, ({ one }) => ({
  competitor: one(competitors, {
    fields: [rawPosts.competitorId],
    references: [competitors.id],
  }),
  signal: one(signals, {
    fields: [rawPosts.id],
    references: [signals.rawPostId],
  }),
}));

export const signalsRelations = relations(signals, ({ one }) => ({
  rawPost: one(rawPosts, {
    fields: [signals.rawPostId],
    references: [rawPosts.id],
  }),
  alert: one(alerts, {
    fields: [signals.id],
    references: [alerts.signalId],
  }),
}));

export const alertsRelations = relations(alerts, ({ one }) => ({
  signal: one(signals, {
    fields: [alerts.signalId],
    references: [signals.id],
  }),
}));

export const digestsRelations = relations(digests, ({ one }) => ({
  industry: one(industries, {
    fields: [digests.industryId],
    references: [industries.id],
  }),
}));

export const appSettingsRelations = relations(appSettings, ({ one }) => ({
  industry: one(industries, {
    fields: [appSettings.industryId],
    references: [industries.id],
  }),
}));

export type Industry = typeof industries.$inferSelect;
export type User = typeof users.$inferSelect;
export type Competitor = typeof competitors.$inferSelect;
export type WatchKeywordRow = typeof watchKeywords.$inferSelect;
export type RawPost = typeof rawPosts.$inferSelect;
export type Signal = typeof signals.$inferSelect;
export type Alert = typeof alerts.$inferSelect;
export type Digest = typeof digests.$inferSelect;
export type AppSettings = typeof appSettings.$inferSelect;
export type UserWatch = typeof userWatches.$inferSelect;

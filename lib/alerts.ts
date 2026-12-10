import { and, desc, eq } from "drizzle-orm";
import { DEFAULT_THRESHOLD, qualifiesForAlert } from "@/lib/alert-rule";
import { db } from "@/lib/db";
import {
  alerts,
  appSettings,
  competitors,
  rawPosts,
  signals,
  userWatches,
  type Signal,
} from "@/lib/db/schema";

export type AlertStatus = "new" | "seen" | "dismissed";

export type AlertCard = {
  id: string;
  status: AlertStatus;
  createdAt: string;
  notifiedAt: string | null;
  score: number;
  label: "launch" | "feature" | "noise";
  summary: string;
  rationale: string;
  competitorName: string | null;
  authorUsername: string;
  url: string;
  postedAt: string;
};

/** Alerts of one user, only for accounts the user watches now. */
export async function listAlerts(userId: string, status?: AlertStatus | "all") {
  const rows = await db
    .select({
      alert: alerts,
      signal: signals,
      post: rawPosts,
      competitor: competitors,
    })
    .from(alerts)
    .innerJoin(signals, eq(alerts.signalId, signals.id))
    .innerJoin(rawPosts, eq(signals.rawPostId, rawPosts.id))
    .innerJoin(competitors, eq(rawPosts.competitorId, competitors.id))
    .innerJoin(
      userWatches,
      and(
        eq(userWatches.competitorId, competitors.id),
        eq(userWatches.userId, userId),
        eq(userWatches.active, true),
      ),
    )
    .where(
      and(
        eq(alerts.userId, userId),
        status && status !== "all" ? eq(alerts.status, status) : undefined,
      ),
    )
    .orderBy(desc(rawPosts.postedAt), desc(alerts.createdAt));

  return rows.map(
    (row): AlertCard => ({
      id: row.alert.id,
      status: row.alert.status,
      createdAt: row.alert.createdAt.toISOString(),
      notifiedAt: row.alert.notifiedAt?.toISOString() ?? null,
      score: row.signal.score,
      label: row.signal.label,
      summary: row.signal.summary,
      rationale: row.signal.rationale,
      competitorName: row.competitor.name,
      authorUsername: row.post.authorUsername,
      url: row.post.url,
      postedAt: row.post.postedAt.toISOString(),
    }),
  );
}

export async function updateAlertStatus(
  userId: string,
  id: string,
  status: AlertStatus,
) {
  const [updated] = await db
    .update(alerts)
    .set({ status })
    .where(and(eq(alerts.id, id), eq(alerts.userId, userId)))
    .returning();
  return updated ?? null;
}

/** After ingest scores a post: make an alert for each user who watches it. */
export async function createAlertsForSignal(
  signal: Pick<Signal, "id" | "score" | "label">,
  competitorId: string,
): Promise<number> {
  const watchers = await db
    .select({
      userId: userWatches.userId,
      threshold: appSettings.scoreThreshold,
    })
    .from(userWatches)
    .leftJoin(appSettings, eq(appSettings.userId, userWatches.userId))
    .where(
      and(
        eq(userWatches.competitorId, competitorId),
        eq(userWatches.active, true),
      ),
    );

  const userIds = watchers
    .filter((row) =>
      qualifiesForAlert(signal, row.threshold ?? DEFAULT_THRESHOLD),
    )
    .map((row) => row.userId);
  if (userIds.length === 0) return 0;

  const inserted = await db
    .insert(alerts)
    .values(userIds.map((userId) => ({ userId, signalId: signal.id })))
    .onConflictDoNothing()
    .returning({ id: alerts.id });
  return inserted.length;
}

/** When a user starts to watch an account: alerts for its scored posts. */
export async function backfillAlertsForWatch(
  userId: string,
  competitorId: string,
  threshold: number,
): Promise<number> {
  const rows = await db
    .select({ id: signals.id, score: signals.score, label: signals.label })
    .from(signals)
    .innerJoin(rawPosts, eq(signals.rawPostId, rawPosts.id))
    .where(eq(rawPosts.competitorId, competitorId));
  const qualifying = rows.filter((row) => qualifiesForAlert(row, threshold));
  if (qualifying.length === 0) return 0;

  const inserted = await db
    .insert(alerts)
    .values(qualifying.map((row) => ({ userId, signalId: row.id })))
    .onConflictDoNothing()
    .returning({ id: alerts.id });
  return inserted.length;
}

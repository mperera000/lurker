import { and, desc, eq, gte } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  alerts,
  competitors,
  digests,
  rawPosts,
  signals,
  userWatches,
} from "@/lib/db/schema";
import { getAppSettings } from "@/lib/settings";

/** A digest of one user's alerts in the last `hours`. */
export async function generateDigest(
  userId: string,
  options?: { hours?: number },
) {
  const hours = options?.hours ?? 24;
  const periodEnd = new Date();
  const periodStart = new Date(periodEnd.getTime() - hours * 3600_000);

  const settings = await getAppSettings(userId);
  if (!settings?.industry) {
    throw new Error("No industry is set up yet. Try again later.");
  }

  const rows = await db
    .select({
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
    .where(and(eq(alerts.userId, userId), gte(signals.createdAt, periodStart)))
    .orderBy(desc(signals.score), desc(signals.createdAt));

  const bodyMd = renderDigestMarkdown({
    industryName: settings.industry.name,
    periodStart,
    periodEnd,
    threshold: settings.scoreThreshold,
    rows: rows.map((row) => ({
      label: row.signal.label,
      score: row.signal.score,
      summary: row.signal.summary,
      rationale: row.signal.rationale,
      competitorName: row.competitor.name,
      url: row.post.url,
      postedAt: row.post.postedAt,
    })),
  });

  const [digest] = await db
    .insert(digests)
    .values({
      userId,
      industryId: settings.industryId,
      periodStart,
      periodEnd,
      bodyMd,
    })
    .returning();
  console.info("[digest] generated", { userId, items: rows.length });

  return digest;
}

export async function listDigests(userId: string) {
  return db
    .select()
    .from(digests)
    .where(eq(digests.userId, userId))
    .orderBy(desc(digests.createdAt));
}

export async function getDigest(userId: string, id: string) {
  return db.query.digests.findFirst({
    where: and(eq(digests.id, id), eq(digests.userId, userId)),
  });
}

function renderDigestMarkdown(input: {
  industryName: string;
  periodStart: Date;
  periodEnd: Date;
  threshold: number;
  rows: Array<{
    label: string;
    score: number;
    summary: string;
    rationale: string;
    competitorName: string;
    url: string;
    postedAt: Date;
  }>;
}): string {
  const launches = input.rows.filter((row) => row.label === "launch");
  const features = input.rows.filter((row) => row.label === "feature");
  const lines = [
    `# ${input.industryName} launch digest`,
    "",
    `Period: ${input.periodStart.toISOString()} → ${input.periodEnd.toISOString()}`,
    `Threshold: ${input.threshold.toFixed(2)} · ${input.rows.length} high-score signal(s)`,
    "",
    `## Launches (${launches.length})`,
    "",
  ];

  if (launches.length === 0) {
    lines.push("_No launch-class signals in this window._", "");
  } else {
    for (const row of launches) {
      lines.push(formatItem(row), "");
    }
  }

  lines.push(`## Features (${features.length})`, "");
  if (features.length === 0) {
    lines.push("_No feature-class signals in this window._", "");
  } else {
    for (const row of features) {
      lines.push(formatItem(row), "");
    }
  }

  return lines.join("\n").trim() + "\n";
}

function formatItem(row: {
  competitorName: string;
  score: number;
  summary: string;
  url: string;
  rationale: string;
  postedAt: Date;
}): string {
  return [
    `### ${row.competitorName} · ${row.score.toFixed(2)}`,
    "",
    row.summary,
    "",
    `- Posted: ${row.postedAt.toISOString()}`,
    `- [Open on X](${row.url})`,
    `- Rationale: ${row.rationale}`,
  ].join("\n");
}

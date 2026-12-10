import { and, count, desc, eq } from "drizzle-orm";
import {
  canAddWatch,
  DEFAULT_THRESHOLD,
  WATCH_CAP,
} from "@/lib/alert-rule";
import { backfillAlertsForWatch } from "@/lib/alerts";
import { db } from "@/lib/db";
import { competitors, industries, userWatches } from "@/lib/db/schema";
import { isValidHandle } from "@/lib/grok/verified-accounts";
import { findOrCreateCompetitor } from "@/lib/picker/catalog";
import { getAppSettings } from "@/lib/settings";

export { WATCH_CAP };

export type WatchRow = {
  id: string;
  name: string;
  xUsername: string;
  active: boolean;
  industryName: string;
};

export class WatchError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: "cap" | "duplicate" | "invalid" | "setup" = "setup",
  ) {
    super(message);
  }
}

/** The accounts one user watches. `id` is the competitor id. */
export async function listWatches(userId: string): Promise<WatchRow[]> {
  return db
    .select({
      id: competitors.id,
      name: competitors.name,
      xUsername: competitors.xUsername,
      active: userWatches.active,
      industryName: industries.name,
    })
    .from(userWatches)
    .innerJoin(competitors, eq(userWatches.competitorId, competitors.id))
    .innerJoin(industries, eq(competitors.industryId, industries.id))
    .where(eq(userWatches.userId, userId))
    .orderBy(desc(userWatches.createdAt));
}

export async function hasActiveWatch(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: userWatches.id })
    .from(userWatches)
    .where(and(eq(userWatches.userId, userId), eq(userWatches.active, true)))
    .limit(1);
  return Boolean(row);
}

/**
 * Watch an X account. Uses the shared competitor row for that handle,
 * or makes one in the user's industry.
 */
export async function addWatch(
  userId: string,
  input: { name: string; xUsername: string },
): Promise<WatchRow> {
  const [{ value: watchCount }] = await db
    .select({ value: count() })
    .from(userWatches)
    .where(eq(userWatches.userId, userId));
  if (!canAddWatch(watchCount)) {
    throw new WatchError(
      `You can watch up to ${WATCH_CAP} accounts. Remove one to add another.`,
      409,
      "cap",
    );
  }

  const settings = await getAppSettings(userId);
  if (!settings) {
    throw new WatchError("No industry is set up yet. Try again later.", 409);
  }

  if (!isValidHandle(input.xUsername)) {
    throw new WatchError(
      "That is not an X username. Use letters, numbers, or _ (up to 15).",
      400,
      "invalid",
    );
  }
  const competitor = await findOrCreateCompetitor(input, settings.industryId);

  const [watch] = await db
    .insert(userWatches)
    .values({ userId, competitorId: competitor.id })
    .onConflictDoNothing()
    .returning();
  if (!watch) {
    throw new WatchError(
      `You already watch @${competitor.xUsername}.`,
      409,
      "duplicate",
    );
  }

  const backfilled = await backfillAlertsForWatch(
    userId,
    competitor.id,
    settings.scoreThreshold ?? DEFAULT_THRESHOLD,
  );
  console.info("[watches] added", {
    userId,
    competitorId: competitor.id,
    backfilled,
  });

  const industry = await db.query.industries.findFirst({
    where: eq(industries.id, competitor.industryId),
  });
  return {
    id: competitor.id,
    name: competitor.name,
    xUsername: competitor.xUsername,
    active: watch.active,
    industryName: industry?.name ?? "",
  };
}

/** Watch several accounts. Stops at the cap; skips ones already watched. */
export async function addWatches(
  userId: string,
  accounts: Array<{ name: string; xUsername: string }>,
): Promise<{ added: WatchRow[]; skipped: string[]; message: string | null }> {
  const added: WatchRow[] = [];
  const skipped: string[] = [];
  let message: string | null = null;
  for (const account of accounts) {
    try {
      added.push(await addWatch(userId, account));
    } catch (error) {
      if (!(error instanceof WatchError)) throw error;
      skipped.push(account.xUsername);
      if (error.code === "cap") message = error.message;
    }
  }
  return { added, skipped, message };
}

export async function setWatchActive(
  userId: string,
  competitorId: string,
  active: boolean,
): Promise<boolean> {
  const [updated] = await db
    .update(userWatches)
    .set({ active })
    .where(
      and(
        eq(userWatches.userId, userId),
        eq(userWatches.competitorId, competitorId),
      ),
    )
    .returning();
  console.info("[watches] set active", { userId, competitorId, active });
  return Boolean(updated);
}

/** Stops the watch. The shared competitor row stays for other users. */
export async function removeWatch(
  userId: string,
  competitorId: string,
): Promise<boolean> {
  const [removed] = await db
    .delete(userWatches)
    .where(
      and(
        eq(userWatches.userId, userId),
        eq(userWatches.competitorId, competitorId),
      ),
    )
    .returning();
  console.info("[watches] removed", { userId, competitorId });
  return Boolean(removed);
}

/**
 * Watch the first industry's active accounts (up to the cap), so a new
 * guest sees a full feed on the first screen.
 */
export async function watchStarterSet(userId: string): Promise<number> {
  const settings = await getAppSettings(userId);
  if (!settings) return 0;

  const starters = await db
    .select({ id: competitors.id })
    .from(competitors)
    .where(
      and(
        eq(competitors.industryId, settings.industryId),
        eq(competitors.active, true),
      ),
    )
    .orderBy(competitors.createdAt)
    .limit(WATCH_CAP);
  if (starters.length === 0) return 0;

  await db
    .insert(userWatches)
    .values(starters.map((row) => ({ userId, competitorId: row.id })))
    .onConflictDoNothing();
  for (const row of starters) {
    await backfillAlertsForWatch(userId, row.id, settings.scoreThreshold);
  }
  console.info("[watches] starter set", { userId, count: starters.length });
  return starters.length;
}

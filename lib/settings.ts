import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { appSettings } from "@/lib/db/schema";

const DEFAULT_CRON_NOTES = `Ingest runs every 30 minutes via Vercel Cron → POST /api/cron/ingest.
Quiet hours are stored but not enforced in v1.`;

/** The user's settings. Made on first use with the first industry. */
export async function getAppSettings(userId: string) {
  const existing = await db.query.appSettings.findFirst({
    where: eq(appSettings.userId, userId),
    with: { industry: true },
  });
  if (existing) return existing;

  const industry = await db.query.industries.findFirst({
    orderBy: (table, { asc }) => [asc(table.createdAt)],
  });
  if (!industry) return null;

  await db
    .insert(appSettings)
    .values({
      userId,
      industryId: industry.id,
      scoreThreshold: 0.65,
      cronNotes: DEFAULT_CRON_NOTES,
    })
    .onConflictDoNothing({ target: appSettings.userId });
  console.info("[settings] created", { userId, industryId: industry.id });

  return db.query.appSettings.findFirst({
    where: eq(appSettings.userId, userId),
    with: { industry: true },
  });
}

/** Switch the user's industry. Their watches stay. */
export async function setUserIndustry(userId: string, industryId: string) {
  const current = await getAppSettings(userId);
  if (!current) throw new Error("Settings are not ready yet. Try again in a minute.");
  await db
    .update(appSettings)
    .set({ industryId, updatedAt: new Date() })
    .where(eq(appSettings.id, current.id));
  console.info("[settings] industry changed", { userId, industryId });
  return getAppSettings(userId);
}

export async function updateAppSettings(
  userId: string,
  input: {
    scoreThreshold?: number;
    cronNotes?: string;
    quietHoursStart?: string | null;
    quietHoursEnd?: string | null;
  },
) {
  const current = await getAppSettings(userId);
  if (!current) {
    throw new Error("Settings are not ready yet. Try again in a minute.");
  }

  await db
    .update(appSettings)
    .set({
      scoreThreshold:
        input.scoreThreshold !== undefined
          ? input.scoreThreshold
          : current.scoreThreshold,
      cronNotes:
        input.cronNotes !== undefined ? input.cronNotes : current.cronNotes,
      quietHoursStart:
        input.quietHoursStart !== undefined
          ? input.quietHoursStart
          : current.quietHoursStart,
      quietHoursEnd:
        input.quietHoursEnd !== undefined
          ? input.quietHoursEnd
          : current.quietHoursEnd,
      updatedAt: new Date(),
    })
    .where(eq(appSettings.id, current.id));
  console.info("[settings] updated", { userId });

  return getAppSettings(userId);
}

import { and, asc, eq, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { competitors, type Competitor } from "@/lib/db/schema";
import type { SuggestedCompetitor } from "@/lib/grok/verified-accounts";

export type CatalogMatch = { name: string; xUsername: string };

/**
 * The shared competitor row for an exact @username (case does not matter on X),
 * or a new one in `industryId`. The username is stored exactly as given.
 */
export async function findOrCreateCompetitor(
  account: SuggestedCompetitor,
  industryId: string,
): Promise<Competitor> {
  const existing = await db.query.competitors.findFirst({
    where: sql`lower(${competitors.xUsername}) = ${account.xUsername.toLowerCase()}`,
  });
  if (existing) return existing;

  const [created] = await db
    .insert(competitors)
    .values({ industryId, name: account.name, xUsername: account.xUsername })
    .onConflictDoNothing()
    .returning();
  if (created) return created;

  const raced = await db.query.competitors.findFirst({
    where: sql`lower(${competitors.xUsername}) = ${account.xUsername.toLowerCase()}`,
  });
  if (!raced) throw new Error("Could not save that account.");
  return raced;
}

/** Free, instant search: accounts anyone has watched or been shown, by name or @username prefix. */
export async function searchCatalog(
  query: string,
  industryId: string | null,
  limit = 8,
): Promise<CatalogMatch[]> {
  const prefix = `${query.trim().toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const sameIndustry = industryId
    ? sql`case when ${competitors.industryId} = ${industryId} then 0 else 1 end`
    : sql`0`;
  return db
    .select({ name: competitors.name, xUsername: competitors.xUsername })
    .from(competitors)
    .where(
      and(
        eq(competitors.active, true),
        or(
          sql`lower(${competitors.name}) like ${prefix}`,
          sql`lower(${competitors.xUsername}) like ${prefix}`,
        ),
      ),
    )
    .orderBy(sameIndustry, asc(competitors.name))
    .limit(limit);
}

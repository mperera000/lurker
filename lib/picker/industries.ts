import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  competitors,
  industries,
  industryTopAccounts,
  type Industry,
} from "@/lib/db/schema";
import { suggestCompanies } from "@/lib/grok/suggest-companies";
import { findOrCreateCompetitor, type CatalogMatch } from "@/lib/picker/catalog";
import { takePaidLookup } from "@/lib/picker/paid-lookups";
import { industrySlug } from "@/lib/picker/policy";
import { findUsIndustry } from "@/lib/us-industries";

export class PickerError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** An industry from the list, or one already in the database (e.g. Voice AI). */
export async function findOrCreateIndustry(name: string): Promise<Industry> {
  const existing = await db.query.industries.findFirst({
    where: sql`lower(${industries.name}) = ${name.trim().toLowerCase()}`,
  });
  if (existing) return existing;

  const listed = findUsIndustry(name);
  if (!listed) throw new PickerError("Pick an industry from the list.", 400);

  await db
    .insert(industries)
    .values({ slug: industrySlug(listed), name: listed })
    .onConflictDoNothing();
  const created = await db.query.industries.findFirst({
    where: eq(industries.slug, industrySlug(listed)),
  });
  if (!created) throw new PickerError("Could not save that industry.", 500);
  return created;
}

/** Saved top accounts for an industry, best first. Free. */
export async function savedTopAccounts(industryId: string): Promise<CatalogMatch[]> {
  return db
    .select({ name: competitors.name, xUsername: competitors.xUsername })
    .from(industryTopAccounts)
    .innerJoin(competitors, eq(industryTopAccounts.competitorId, competitors.id))
    .where(eq(industryTopAccounts.industryId, industryId))
    .orderBy(asc(industryTopAccounts.rank));
}

/**
 * Top 5 accounts for an industry. Uses the saved list when there is one.
 * Otherwise asks Grok once and saves it for everyone.
 * `payer` is the user charged against the daily limit; null means a trusted script.
 */
export async function topAccountsFor(
  industry: Industry,
  payer: string | null,
): Promise<CatalogMatch[]> {
  const saved = await savedTopAccounts(industry.id);
  if (saved.length > 0) return saved;

  if (payer && !(await takePaidLookup(payer, "top"))) {
    throw new PickerError(
      "No saved list for this industry yet. Search for accounts below instead.",
      429,
    );
  }

  let found;
  try {
    found = await suggestCompanies(industry.name);
  } catch (error) {
    const code = error instanceof Error ? error.message : "unknown";
    if (code === "missing_xai_key") {
      throw new PickerError("Company lookup is not set up yet.", 503);
    }
    throw new PickerError(
      "Could not find companies for that industry. Search for accounts below instead.",
      502,
    );
  }

  for (const [index, account] of found.entries()) {
    const competitor = await findOrCreateCompetitor(account, industry.id);
    await db
      .insert(industryTopAccounts)
      .values({ industryId: industry.id, competitorId: competitor.id, rank: index + 1 })
      .onConflictDoNothing();
  }
  console.info("[picker] saved top accounts", { industry: industry.name, count: found.length });
  return savedTopAccounts(industry.id);
}

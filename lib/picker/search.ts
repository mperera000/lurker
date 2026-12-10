import { searchCompaniesByPrefix } from "@/lib/grok/suggest-companies";
import type { Industry } from "@/lib/db/schema";
import { findOrCreateCompetitor, searchCatalog } from "@/lib/picker/catalog";
import { takePaidLookup } from "@/lib/picker/paid-lookups";
import { MIN_CATALOG_MATCHES, MIN_SEARCH_CHARS } from "@/lib/picker/policy";

export type SearchMatch = {
  name: string;
  xUsername: string;
  source: "catalog" | "x";
};

export type SearchResult = {
  items: SearchMatch[];
  /** True when the user asked for an X search but is out of lookups (or a guest). */
  limited: boolean;
};

/**
 * Type-ahead. `deep` = false: free catalog only (every keystroke).
 * `deep` = true: also ask Grok when the catalog has few matches (after a pause).
 * Accounts Grok finds are saved to the catalog, so the next person gets them free.
 */
export async function searchAccounts(input: {
  userId: string;
  industry: Industry;
  query: string;
  deep: boolean;
}): Promise<SearchResult> {
  const query = input.query.trim().replace(/^@/, "");
  if (query.length < MIN_SEARCH_CHARS) return { items: [], limited: false };

  const catalog = await searchCatalog(query, input.industry.id);
  const items: SearchMatch[] = catalog.map((row) => ({ ...row, source: "catalog" }));
  if (!input.deep || items.length >= MIN_CATALOG_MATCHES) {
    return { items, limited: false };
  }

  if (!(await takePaidLookup(input.userId, "search"))) {
    return { items, limited: true };
  }

  try {
    const found = await searchCompaniesByPrefix(input.industry.name, query);
    const known = new Set(items.map((row) => row.xUsername.toLowerCase()));
    for (const account of found) {
      if (known.has(account.xUsername.toLowerCase())) continue;
      const saved = await findOrCreateCompetitor(account, input.industry.id);
      known.add(saved.xUsername.toLowerCase());
      items.push({ name: saved.name, xUsername: saved.xUsername, source: "x" });
    }
  } catch (error) {
    console.error("[picker] X search failed", {
      query,
      code: error instanceof Error ? error.message : "unknown",
    });
  }
  return { items, limited: false };
}

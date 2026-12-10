import { grokXSearchWithSources } from "@/lib/grok/x-search";
import {
  parseVerifiedAccounts,
  type SuggestedCompetitor,
} from "@/lib/grok/verified-accounts";

export type { SuggestedCompetitor };

const TOP = 5;

const RULES = `For each account, give one URL of a real recent post by that account that you found with X search.
Return JSON only: [{"name":"","xUsername":"","postUrl":""}].
xUsername must be the exact current X username without @. Do not invent handles or URLs. Omit any account you cannot find a post for.`;

/** Grok's top 5 X accounts for an industry. Only verified handles. Paid call. */
export async function suggestCompanies(
  industry: string,
): Promise<SuggestedCompetitor[]> {
  const { text, citations } = await grokXSearchWithSources(
    `Name the ${TOP} most prominent companies in the "${industry}" industry that have an official X account and posted there recently.\n${RULES}`,
  );
  const accounts = parseVerifiedAccounts(text, citations, TOP);
  console.info("[grok] top accounts", { industry, count: accounts.length });
  if (accounts.length === 0) {
    console.error("[grok] top accounts empty", { industry, preview: text.slice(0, 300) });
    throw new Error("no_companies");
  }
  return accounts;
}

/** Grok search: X accounts in an industry whose name or @username starts with `prefix`. Paid call. */
export async function searchCompaniesByPrefix(
  industry: string,
  prefix: string,
): Promise<SuggestedCompetitor[]> {
  const { text, citations } = await grokXSearchWithSources(
    `Find up to 5 X accounts of companies or well-known people in the "${industry}" industry whose name or X username starts with "${prefix}" (case does not matter).\n${RULES}`,
  );
  const accounts = parseVerifiedAccounts(text, citations, 5);
  console.info("[grok] prefix search", { industry, prefix, count: accounts.length });
  return accounts;
}

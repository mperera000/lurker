// Pure rules for the competitor picker. No database, so tests can use them.

/** Paid Grok lookups (top 5 for a new industry, or a deep search) per user per day. */
export const PAID_LOOKUPS_PER_DAY = 10;
/** Ask Grok only when the free catalog has fewer matches than this. */
export const MIN_CATALOG_MATCHES = 3;
/** Search starts after this many letters. */
export const MIN_SEARCH_CHARS = 2;

export function canUsePaidLookup(input: {
  isGuest: boolean;
  usedToday: number;
}): boolean {
  return !input.isGuest && input.usedToday < PAID_LOOKUPS_PER_DAY;
}

export function industrySlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** What the person typed, cleaned only of a leading @ and spaces. Never rewritten. */
export function cleanHandleInput(value: string): string {
  return value.trim().replace(/^@/, "");
}

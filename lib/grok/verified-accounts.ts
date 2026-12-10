// Pure parsing for Grok account answers. No network, so tests can use it.

export type SuggestedCompetitor = {
  name: string;
  xUsername: string;
};

const HANDLE = /^[A-Za-z0-9_]{1,15}$/;
const STATUS_ID = /\/status\/(\d+)/;

/** The exact format X allows for a username (without @). */
export function isValidHandle(value: string): boolean {
  return HANDLE.test(value);
}

/** Post ids from the URLs Grok cites, e.g. https://x.com/i/status/123. */
export function citedStatusIds(citations: string[]): Set<string> {
  const ids = new Set<string>();
  for (const url of citations) {
    const match = url.match(STATUS_ID);
    if (match?.[1]) ids.add(match[1]);
  }
  return ids;
}

/**
 * Reads Grok's JSON list of {name, xUsername, postUrl}. Keeps a row only
 * when postUrl is a post by that same @username AND Grok really fetched
 * that post (its id is in the citations). This stops invented handles.
 */
export function parseVerifiedAccounts(
  text: string,
  citations: string[],
  limit: number,
): SuggestedCompetitor[] {
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const cited = citedStatusIds(citations);
  const seen = new Set<string>();
  const accounts: SuggestedCompetitor[] = [];

  for (const row of parsed) {
    if (!row || typeof row !== "object") continue;
    const record = row as { name?: unknown; xUsername?: unknown; postUrl?: unknown };
    const name = typeof record.name === "string" ? record.name.trim() : "";
    const xUsername =
      typeof record.xUsername === "string"
        ? record.xUsername.replace(/^@/, "").trim()
        : "";
    const postUrl = typeof record.postUrl === "string" ? record.postUrl.trim() : "";
    if (!name || !isValidHandle(xUsername)) continue;

    const post = postUrl.match(
      /^https:\/\/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)/,
    );
    if (!post) continue;
    if (post[1]!.toLowerCase() !== xUsername.toLowerCase()) continue;
    if (!cited.has(post[2]!)) continue;

    const key = xUsername.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    accounts.push({ name, xUsername });
    if (accounts.length === limit) break;
  }

  return accounts;
}

import { and, count, eq, gte } from "drizzle-orm";
import { db } from "@/lib/db";
import { paidLookups, users } from "@/lib/db/schema";
import { canUsePaidLookup } from "@/lib/picker/policy";

/**
 * Records one paid Grok lookup if the user may make one.
 * Guests never may. Others get PAID_LOOKUPS_PER_DAY per 24 hours.
 */
export async function takePaidLookup(
  userId: string,
  kind: "top" | "search",
): Promise<boolean> {
  const [user] = await db
    .select({ isGuest: users.isGuest })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) return false;

  const since = new Date(Date.now() - 24 * 3600_000);
  const [{ value: usedToday }] = await db
    .select({ value: count() })
    .from(paidLookups)
    .where(and(eq(paidLookups.userId, userId), gte(paidLookups.createdAt, since)));

  // Fail closed: anything but an explicit false counts as a guest.
  const isGuest = user.isGuest !== false;
  if (!canUsePaidLookup({ isGuest, usedToday })) {
    console.info("[picker] paid lookup refused", { userId, kind, usedToday, guest: isGuest });
    return false;
  }

  await db.insert(paidLookups).values({ userId, kind });
  return true;
}

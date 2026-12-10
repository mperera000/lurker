import { randomUUID } from "node:crypto";
import { and, eq, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { users, type User } from "@/lib/db/schema";
import {
  GUEST_PASSWORD_HASH,
  guestCutoff,
  guestEmail,
} from "@/lib/guest-policy";
import { watchStarterSet } from "@/lib/watches";

/** Deletes guests older than 7 days. Their watches, alerts, and digests go too. */
export async function deleteExpiredGuests(now = new Date()): Promise<number> {
  const removed = await db
    .delete(users)
    .where(and(eq(users.isGuest, true), lt(users.createdAt, guestCutoff(now))))
    .returning({ id: users.id });
  if (removed.length > 0) {
    console.info("[guests] deleted expired", { count: removed.length });
  }
  return removed.length;
}

/** "Try it": a new guest account that already watches the starter accounts. */
export async function createGuestUser(): Promise<User> {
  await deleteExpiredGuests();

  const [guest] = await db
    .insert(users)
    .values({
      email: guestEmail(randomUUID()),
      passwordHash: GUEST_PASSWORD_HASH,
      displayName: "Guest",
      isGuest: true,
    })
    .returning();
  if (!guest) throw new Error("Could not start a guest session.");

  const watches = await watchStarterSet(guest.id);
  console.info("[guests] created", { userId: guest.id, watches });
  return guest;
}

// Pure rules for "Try it" guests. No database, so tests can use them.

export const GUEST_TTL_DAYS = 7;

/** Guests made before this time are deleted. */
export function guestCutoff(now: Date): Date {
  return new Date(now.getTime() - GUEST_TTL_DAYS * 24 * 3600_000);
}

/** Guests have no password. This value never matches verifyPassword. */
export const GUEST_PASSWORD_HASH = "guest:no-password";

export function guestEmail(id: string): string {
  return `guest-${id}@guest.invalid`;
}

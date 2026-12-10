import { describe, expect, it } from "vitest";
import { verifyPassword } from "@/lib/auth/password";
import {
  GUEST_PASSWORD_HASH,
  GUEST_TTL_DAYS,
  guestCutoff,
  guestEmail,
} from "@/lib/guest-policy";

describe("guest policy", () => {
  it("expires guests after 7 days", () => {
    const now = new Date("2026-12-09T12:00:00Z");
    expect(GUEST_TTL_DAYS).toBe(7);
    expect(guestCutoff(now).toISOString()).toBe("2026-12-02T12:00:00.000Z");
  });

  it("never lets a guest sign in with a password", async () => {
    expect(await verifyPassword("", GUEST_PASSWORD_HASH)).toBe(false);
    expect(await verifyPassword("no-password", GUEST_PASSWORD_HASH)).toBe(false);
  });

  it("uses a reserved email domain that cannot get mail", () => {
    expect(guestEmail("abc")).toBe("guest-abc@guest.invalid");
  });
});

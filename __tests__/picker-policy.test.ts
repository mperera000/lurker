import { describe, expect, it } from "vitest";
import {
  canUsePaidLookup,
  cleanHandleInput,
  industrySlug,
  PAID_LOOKUPS_PER_DAY,
} from "@/lib/picker/policy";

describe("canUsePaidLookup", () => {
  it("never lets guests spend on Grok", () => {
    expect(canUsePaidLookup({ isGuest: true, usedToday: 0 })).toBe(false);
  });

  it("caps each user per day", () => {
    expect(canUsePaidLookup({ isGuest: false, usedToday: 0 })).toBe(true);
    expect(canUsePaidLookup({ isGuest: false, usedToday: PAID_LOOKUPS_PER_DAY - 1 })).toBe(true);
    expect(canUsePaidLookup({ isGuest: false, usedToday: PAID_LOOKUPS_PER_DAY })).toBe(false);
  });
});

describe("cleanHandleInput", () => {
  it("removes only a leading @ and spaces, never changes case", () => {
    expect(cleanHandleInput("  @RobinhoodApp ")).toBe("RobinhoodApp");
    expect(cleanHandleInput("stripe")).toBe("stripe");
  });
});

describe("industrySlug", () => {
  it("makes a URL-safe slug", () => {
    expect(industrySlug("Food and beverage")).toBe("food-and-beverage");
    expect(industrySlug("E-commerce")).toBe("e-commerce");
  });
});

import { describe, expect, it } from "vitest";
import {
  canAddWatch,
  qualifiesForAlert,
  WATCH_CAP,
} from "@/lib/alert-rule";

describe("qualifiesForAlert", () => {
  it("alerts on a launch at the user's threshold", () => {
    expect(qualifiesForAlert({ score: 0.8, label: "launch" }, 0.8)).toBe(true);
  });

  it("uses each user's own threshold", () => {
    const signal = { score: 0.7, label: "feature" as const };
    expect(qualifiesForAlert(signal, 0.65)).toBe(true);
    expect(qualifiesForAlert(signal, 0.75)).toBe(false);
  });

  it("never alerts on noise", () => {
    expect(qualifiesForAlert({ score: 0.99, label: "noise" }, 0.1)).toBe(false);
  });
});

describe("canAddWatch", () => {
  it("caps watches at 10", () => {
    expect(WATCH_CAP).toBe(10);
    expect(canAddWatch(9)).toBe(true);
    expect(canAddWatch(10)).toBe(false);
  });
});

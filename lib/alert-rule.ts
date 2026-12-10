// Pure rules for alerts and watches. No database, so tests and scripts can use them.

export const DEFAULT_THRESHOLD = 0.65;
export const WATCH_CAP = 10;

/** A signal becomes an alert for a user at or above their threshold. */
export function qualifiesForAlert(
  signal: { score: number; label: "launch" | "feature" | "noise" },
  threshold: number,
): boolean {
  return (
    signal.score >= threshold &&
    (signal.label === "launch" || signal.label === "feature")
  );
}

export function canAddWatch(currentCount: number): boolean {
  return currentCount < WATCH_CAP;
}

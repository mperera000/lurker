"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { WatchRow } from "@/lib/watches";

type TopAccount = { name: string; xUsername: string; watching: boolean };

/** The industry's top accounts, ticked by default. "Watch these" adds the ticked ones. */
export function TopAccounts({
  industry,
  slotsLeft,
  watched,
  onAdded,
}: {
  industry: string;
  slotsLeft: number;
  watched: Set<string>;
  onAdded: (rows: WatchRow[]) => void;
}) {
  const [accounts, setAccounts] = useState<TopAccount[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Everything starts ticked; we remember only what the person unticks.
  const [unticked, setUnticked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  // The parent remounts this per industry (key), so state starts empty.
  useEffect(() => {
    let live = true;
    fetch(`/api/industries/top?industry=${encodeURIComponent(industry)}`)
      .then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!live) return;
        if (!response.ok) throw new Error(data?.error ?? "Could not load accounts.");
        setAccounts(data.accounts as TopAccount[]);
      })
      .catch((err: unknown) => {
        if (live) setError(err instanceof Error ? err.message : "Could not load accounts.");
      });
    return () => {
      live = false;
    };
  }, [industry, reload]);

  function toggle(handle: string, on: boolean) {
    setUnticked((current) => {
      const next = new Set(current);
      if (on) next.delete(handle);
      else next.add(handle);
      return next;
    });
  }

  const tickedOpen = (accounts ?? [])
    .map((a) => a.xUsername)
    .filter((h) => !watched.has(h.toLowerCase()) && !unticked.has(h));
  const ticked = new Set(tickedOpen);

  async function watchTicked() {
    if (!accounts) return;
    const picks = accounts.filter((a) => ticked.has(a.xUsername));
    setBusy(true);
    try {
      const response = await fetch("/api/competitors/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accounts: picks }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error ?? "Could not add those accounts.");
      onAdded(data.added as WatchRow[]);
      if (data.message) toast.error(data.message);
      else toast.success(`Now watching ${data.added.length} account${data.added.length === 1 ? "" : "s"}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add those accounts.");
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return (
      <div className="space-y-2 text-sm">
        <p className="text-muted-foreground">{error}</p>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setError(null);
            setAccounts(null);
            setReload((n) => n + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (!accounts) {
    return (
      <p aria-live="polite" className="text-sm text-muted-foreground">
        Finding the top accounts in {industry}… The first time for an industry
        can take about 30 seconds.
      </p>
    );
  }

  const overCap = tickedOpen.length > slotsLeft;

  return (
    <div className="space-y-3">
      <fieldset className="space-y-1">
        <legend className="sr-only">Top accounts in {industry}</legend>
        {accounts.map((account) => {
          const isWatched = watched.has(account.xUsername.toLowerCase());
          const inputId = `top-${account.xUsername}`;
          return (
            <label
              key={account.xUsername}
              htmlFor={inputId}
              className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 hover:bg-secondary/50"
            >
              <input
                id={inputId}
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={isWatched || ticked.has(account.xUsername)}
                disabled={isWatched}
                onChange={(event) => toggle(account.xUsername, event.target.checked)}
              />
              <span className="text-sm font-medium">{account.name}</span>
              <span className="font-mono text-xs text-muted-foreground">
                @{account.xUsername}
              </span>
              {isWatched ? (
                <span className="ml-auto text-[11px] text-muted-foreground">Watching</span>
              ) : null}
            </label>
          );
        })}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          onClick={watchTicked}
          disabled={busy || tickedOpen.length === 0 || overCap}
        >
          {busy ? "Adding…" : `Watch these (${tickedOpen.length})`}
        </Button>
        {overCap ? (
          <p className="text-xs text-muted-foreground">
            You have {slotsLeft} spot{slotsLeft === 1 ? "" : "s"} left. Untick some, or remove a watch below.
          </p>
        ) : null}
      </div>
    </div>
  );
}

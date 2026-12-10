"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/watch-picker/combobox";
import { searchUsIndustries } from "@/lib/us-industries";

/** Shows the user's industry; "Change" opens a type-ahead of the industry list. */
export function IndustrySelect({
  industry,
  onChange,
}: {
  industry: string;
  onChange: (name: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);

  const matches = useMemo(
    () => searchUsIndustries(query).slice(0, 12),
    [query],
  );

  async function choose(name: string) {
    setBusy(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ industry: name }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error ?? "Could not change the industry");
      onChange(data.item.industryName ?? name);
      setEditing(false);
      setQuery("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not change the industry");
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Industry:</span>
        <span className="font-medium">{industry}</span>
        <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
          Change industry
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2">
      <div className="flex-1">
        <Combobox
          label="Industry"
          value={query}
          onValueChange={setQuery}
          placeholder="Type an industry, e.g. Fintech"
          autoFocus
          disabled={busy}
          options={matches.map((name) => ({ key: name, label: name }))}
          onSelect={choose}
          status={busy ? "Saving…" : query && matches.length === 0 ? "No industry matches. Try a shorter word." : null}
        />
      </div>
      <Button
        size="sm"
        variant="ghost"
        className="mt-7"
        onClick={() => setEditing(false)}
      >
        Cancel
      </Button>
    </div>
  );
}

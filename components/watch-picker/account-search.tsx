"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Combobox } from "@/components/watch-picker/combobox";
import { isValidHandle } from "@/lib/grok/verified-accounts";
import { cleanHandleInput, MIN_CATALOG_MATCHES, MIN_SEARCH_CHARS } from "@/lib/picker/policy";
import type { SearchMatch } from "@/lib/picker/search";
import type { WatchRow } from "@/lib/watches";

const CATALOG_DELAY_MS = 200;
const X_SEARCH_DELAY_MS = 700;

/**
 * Type a name or @username. Shows saved accounts at once, asks X (Grok)
 * after a pause if few match, and always offers the exact @username typed.
 */
export function AccountSearch({
  industry,
  full,
  watched,
  onAdded,
}: {
  industry: string;
  full: boolean;
  watched: Set<string>;
  onAdded: (row: WatchRow) => void;
}) {
  const [query, setQuery] = useState("");
  // Results and messages are tagged with the query they belong to,
  // so an old answer never shows for new text.
  const [result, setResult] = useState<{ query: string; items: SearchMatch[] }>({
    query: "",
    items: [],
  });
  const [note, setNote] = useState<{ query: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const request = useRef(0);

  const typed = cleanHandleInput(query);
  const matches = result.query === typed ? result.items : [];
  const status = note && note.query === typed ? note.text : null;

  useEffect(() => {
    const id = ++request.current;
    if (typed.length < MIN_SEARCH_CHARS) return;
    const say = (text: string | null) =>
      setNote(text ? { query: typed, text } : null);

    const load = async (deep: boolean) => {
      const response = await fetch(
        `/api/competitors/search?q=${encodeURIComponent(typed)}${deep ? "&deep=1" : ""}`,
      );
      const data = await response.json().catch(() => null);
      if (id !== request.current) return null;
      if (!response.ok) {
        say(data?.error ?? "Search is not working right now. Type the exact @username.");
        return null;
      }
      setResult({ query: typed, items: data.items as SearchMatch[] });
      say(
        data.limited
          ? "No more X searches today. You can still add the exact @username."
          : null,
      );
      return data.items as SearchMatch[];
    };

    let deepTimer: ReturnType<typeof setTimeout> | undefined;
    const catalogTimer = setTimeout(async () => {
      const found = await load(false);
      if (found && found.length < MIN_CATALOG_MATCHES) {
        deepTimer = setTimeout(async () => {
          if (id !== request.current) return;
          say("Searching X…");
          await load(true);
        }, X_SEARCH_DELAY_MS - CATALOG_DELAY_MS);
      }
    }, CATALOG_DELAY_MS);

    return () => {
      clearTimeout(catalogTimer);
      if (deepTimer) clearTimeout(deepTimer);
    };
  }, [typed, industry]);

  async function watch(name: string, xUsername: string) {
    setBusy(true);
    try {
      const response = await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, xUsername }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error ?? "Could not add that account.");
      onAdded(data.item as WatchRow);
      toast.success(`Now watching @${data.item.xUsername}`);
      setQuery("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add that account.");
    } finally {
      setBusy(false);
    }
  }

  const exactListed = matches.some(
    (m) => m.xUsername.toLowerCase() === typed.toLowerCase(),
  );
  const options = matches.map((m) => {
    const isWatched = watched.has(m.xUsername.toLowerCase());
    return {
      key: `match:${m.xUsername}`,
      label: (
        <span className="flex items-center gap-2">
          <span className="font-medium">{m.name}</span>
          <span className="font-mono text-xs text-muted-foreground">@{m.xUsername}</span>
          {m.source === "x" ? <Badge variant="outline">Found on X</Badge> : null}
          {isWatched ? (
            <span className="ml-auto text-[11px] text-muted-foreground">Watching</span>
          ) : null}
        </span>
      ),
    };
  });
  if (typed && isValidHandle(typed) && !exactListed) {
    options.push({
      key: `exact:${typed}`,
      label: (
        <span>
          Watch <span className="font-mono">@{typed}</span>
          <span className="ml-2 text-[11px] text-muted-foreground">exact username</span>
        </span>
      ),
    });
  }

  function select(key: string) {
    const [kind, handle] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
    if (watched.has(handle.toLowerCase())) {
      toast.message(`You already watch @${handle}.`);
      return;
    }
    const match = matches.find((m) => m.xUsername === handle);
    void watch(kind === "match" && match ? match.name : handle, handle);
  }

  const invalid = typed.length > 0 && !isValidHandle(typed) && matches.length === 0;

  return (
    <Combobox
      label="Add another account"
      value={query}
      onValueChange={setQuery}
      placeholder={full ? "You are watching 10 of 10" : "Type a company or @username"}
      disabled={busy || full}
      options={options}
      onSelect={select}
      status={
        full
          ? "Remove a watch below to add another."
          : invalid
            ? "X usernames use letters, numbers, or _ (up to 15)."
            : status
    }
    />
  );
}

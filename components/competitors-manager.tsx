"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { AccountSearch } from "@/components/watch-picker/account-search";
import { IndustrySelect } from "@/components/watch-picker/industry-select";
import { TopAccounts } from "@/components/watch-picker/top-accounts";
import type { WatchRow } from "@/lib/watches";

type CompetitorRow = WatchRow;

export function CompetitorsManager({
  initialItems,
  industryName,
  cap,
}: {
  initialItems: CompetitorRow[];
  industryName: string;
  cap: number;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [industry, setIndustry] = useState(industryName);

  const watched = new Set(items.map((item) => item.xUsername.toLowerCase()));
  const slotsLeft = cap - items.length;

  function added(rows: CompetitorRow[]) {
    setItems((current) => [
      ...rows.filter(
        (row) => !current.some((item) => item.id === row.id),
      ),
      ...current,
    ]);
    router.refresh();
  }

  async function toggleActive(row: CompetitorRow, active: boolean) {
    setItems((current) =>
      current.map((item) => (item.id === row.id ? { ...item, active } : item)),
    );
    try {
      const response = await fetch(`/api/competitors/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active }),
      });
      if (!response.ok) throw new Error("Could not update competitor");
      toast.success(active ? "Activated" : "Deactivated");
      router.refresh();
    } catch (error) {
      setItems((current) =>
        current.map((item) =>
          item.id === row.id ? { ...item, active: row.active } : item,
        ),
      );
      toast.error(error instanceof Error ? error.message : "Update failed");
    }
  }

  async function remove(row: CompetitorRow) {
    try {
      const response = await fetch(`/api/competitors/${row.id}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Could not stop the watch");
      setItems((current) => current.filter((item) => item.id !== row.id));
      toast.success(`Stopped watching @${row.xUsername}`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Competitors</h1>
          <p className="text-xs text-muted-foreground">
            Pick the X accounts to watch. Only your feed changes.
          </p>
        </div>
        <p
          className="rounded-md bg-secondary px-2.5 py-1 text-xs font-medium"
          aria-live="polite"
        >
          {items.length} of {cap} picked
        </p>
      </div>

      <Card>
        <CardHeader className="space-y-2">
          <CardTitle>Top accounts in {industry}</CardTitle>
          <IndustrySelect industry={industry} onChange={setIndustry} />
        </CardHeader>
        <CardContent>
          <TopAccounts
            key={industry}
            industry={industry}
            slotsLeft={slotsLeft}
            watched={watched}
            onAdded={added}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <AccountSearch
            industry={industry}
            full={slotsLeft <= 0}
            watched={watched}
            onAdded={(row) => added([row])}
          />
        </CardContent>
      </Card>

      {items.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            You do not watch any accounts yet. Tick the top accounts above, or
            search for one.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>X username</TableHead>
                <TableHead>Industry</TableHead>
                <TableHead>Active</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.name}</TableCell>
                  <TableCell className="font-mono text-xs">
                    @{row.xUsername}
                  </TableCell>
                  <TableCell>{row.industryName}</TableCell>
                  <TableCell>
                    <Switch
                      checked={row.active}
                      onCheckedChange={(checked) => toggleActive(row, checked)}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => remove(row)}
                    >
                      Remove
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}

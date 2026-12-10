import { DigestList } from "@/components/digest-list";
import { Card, CardContent } from "@/components/ui/card";
import { currentUserId } from "@/lib/api";
import { listDigests } from "@/lib/digest";

export const dynamic = "force-dynamic";

export default async function DigestsPage() {
  const userId = await currentUserId();
  if (!userId) return null;

  let rows;
  try {
    rows = await listDigests(userId);
  } catch {
    rows = null;
  }

  if (!rows) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          Database not ready. Run <code>pnpm db:migrate && pnpm db:seed</code>.
        </CardContent>
      </Card>
    );
  }

  return (
    <DigestList
      initialItems={rows.map((row) => ({
        id: row.id,
        periodStart: row.periodStart.toISOString(),
        periodEnd: row.periodEnd.toISOString(),
        createdAt: row.createdAt.toISOString(),
        preview: row.bodyMd.slice(0, 180),
      }))}
    />
  );
}

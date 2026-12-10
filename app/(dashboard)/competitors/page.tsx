import { CompetitorsManager } from "@/components/competitors-manager";
import { Card, CardContent } from "@/components/ui/card";
import { currentUserId } from "@/lib/api";
import { getAppSettings } from "@/lib/settings";
import { listWatches, WATCH_CAP } from "@/lib/watches";

export const dynamic = "force-dynamic";

export default async function CompetitorsPage() {
  const userId = await currentUserId();
  if (!userId) return null;

  let data;
  try {
    data = await Promise.all([getAppSettings(userId), listWatches(userId)]);
  } catch {
    data = null;
  }

  if (!data) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          Database not ready. Run <code>pnpm db:migrate && pnpm db:seed</code>.
        </CardContent>
      </Card>
    );
  }

  const [settings, items] = data;
  return (
    <CompetitorsManager
      initialItems={items}
      industryName={settings?.industry?.name ?? "Unseeded industry"}
      cap={WATCH_CAP}
    />
  );
}

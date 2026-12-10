import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/api";
import {
  findOrCreateIndustry,
  PickerError,
  topAccountsFor,
} from "@/lib/picker/industries";
import { listWatches } from "@/lib/watches";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Top 5 accounts for an industry, marked if the user already watches them. */
export async function GET(request: Request) {
  const { userId, denied } = await requireUser();
  if (denied) return denied;

  const name = new URL(request.url).searchParams.get("industry") ?? "";
  try {
    const industry = await findOrCreateIndustry(name);
    const [accounts, watches] = await Promise.all([
      topAccountsFor(industry, userId),
      listWatches(userId),
    ]);
    const watching = new Set(watches.map((w) => w.xUsername.toLowerCase()));
    return NextResponse.json({
      industry: industry.name,
      accounts: accounts.map((a) => ({
        ...a,
        watching: watching.has(a.xUsername.toLowerCase()),
      })),
    });
  } catch (error) {
    if (error instanceof PickerError) return jsonError(error.message, error.status);
    console.error("[picker] top accounts failed", { name, error });
    return jsonError("Could not load accounts. Try again.", 500);
  }
}

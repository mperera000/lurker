import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/api";
import { searchAccounts } from "@/lib/picker/search";
import { getAppSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Type-ahead for accounts. ?q=rob (free) and &deep=1 (may ask Grok). */
export async function GET(request: Request) {
  const { userId, denied } = await requireUser();
  if (denied) return denied;

  const params = new URL(request.url).searchParams;
  const query = params.get("q") ?? "";
  const deep = params.get("deep") === "1";

  const settings = await getAppSettings(userId);
  if (!settings?.industry) return jsonError("Pick an industry first.", 409);

  try {
    const result = await searchAccounts({
      userId,
      industry: settings.industry,
      query,
      deep,
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("[picker] search failed", { query, error });
    return jsonError("Search is not working right now. Type the exact @username instead.", 500);
  }
}

import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/api";
import { cleanHandleInput } from "@/lib/picker/policy";
import { addWatches } from "@/lib/watches";

export const dynamic = "force-dynamic";

/** Watch several accounts at once (the ticked top 5). */
export async function POST(request: Request) {
  const { userId, denied } = await requireUser();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as {
    accounts?: Array<{ name?: string; xUsername?: string }>;
  } | null;
  const accounts = (body?.accounts ?? [])
    .map((a) => {
      const xUsername = cleanHandleInput(a.xUsername ?? "");
      return { xUsername, name: a.name?.trim() || xUsername };
    })
    .filter((a) => a.xUsername)
    .slice(0, 20);
  if (accounts.length === 0) return jsonError("Pick at least one account.");

  try {
    const result = await addWatches(userId, accounts);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("[watches] batch add failed", { userId, error });
    return jsonError("Could not add those accounts. Try again.", 500);
  }
}

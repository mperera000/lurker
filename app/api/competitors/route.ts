import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/api";
import { addWatch, listWatches, WatchError } from "@/lib/watches";

export const dynamic = "force-dynamic";

export async function GET() {
  const { userId, denied } = await requireUser();
  if (denied) return denied;

  const items = await listWatches(userId);
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const { userId, denied } = await requireUser();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as {
    name?: string;
    xUsername?: string;
  } | null;

  const name = body?.name?.trim();
  const xUsername = body?.xUsername?.replace(/^@/, "").trim();
  if (!name || !xUsername) {
    return jsonError("name and xUsername are required");
  }

  try {
    const item = await addWatch(userId, { name, xUsername });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (error instanceof WatchError) return jsonError(error.message, error.status);
    console.error("[watches] add failed", { userId, error });
    return jsonError("Could not add that account. Try again.", 500);
  }
}

import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/api";
import { removeWatch, setWatchActive } from "@/lib/watches";

/** Turns the user's watch of this competitor on or off. */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { userId, denied } = await requireUser();
  if (denied) return denied;

  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    active?: boolean;
  } | null;
  if (typeof body?.active !== "boolean") {
    return jsonError("active must be true or false");
  }

  const ok = await setWatchActive(userId, id, body.active);
  if (!ok) return jsonError("You do not watch that account", 404);
  return NextResponse.json({ item: { id, active: body.active } });
}

/** Stops the user's watch. Other users keep theirs. */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { userId, denied } = await requireUser();
  if (denied) return denied;

  const { id } = await context.params;
  const ok = await removeWatch(userId, id);
  if (!ok) return jsonError("You do not watch that account", 404);
  return NextResponse.json({ ok: true });
}

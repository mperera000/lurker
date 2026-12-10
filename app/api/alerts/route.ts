import { NextResponse } from "next/server";
import { listAlerts, type AlertStatus } from "@/lib/alerts";
import { jsonError, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { userId, denied } = await requireUser();
  if (denied) return denied;

  const status = new URL(request.url).searchParams.get("status") ?? "new";
  const allowed = new Set(["new", "seen", "dismissed", "all"]);
  if (!allowed.has(status)) {
    return jsonError("status must be new, seen, dismissed, or all");
  }

  const items = await listAlerts(userId, status as AlertStatus | "all");
  return NextResponse.json({ items });
}

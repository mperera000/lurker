import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/api";
import { findOrCreateIndustry, PickerError } from "@/lib/picker/industries";
import {
  getAppSettings,
  setUserIndustry,
  updateAppSettings,
} from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const { userId, denied } = await requireUser();
  if (denied) return denied;

  const settings = await getAppSettings(userId);
  if (!settings) {
    return jsonError("Settings are not ready yet. Try again in a minute.", 404);
  }
  return NextResponse.json({
    item: serialize(settings),
  });
}

export async function PATCH(request: Request) {
  const { userId, denied } = await requireUser();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as {
    industry?: string;
    scoreThreshold?: number;
    cronNotes?: string;
    quietHoursStart?: string | null;
    quietHoursEnd?: string | null;
  } | null;

  if (body?.scoreThreshold !== undefined) {
    const value = Number(body.scoreThreshold);
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      return jsonError("scoreThreshold must be between 0 and 1");
    }
  }

  if (typeof body?.industry === "string") {
    try {
      const industry = await findOrCreateIndustry(body.industry);
      const settings = await setUserIndustry(userId, industry.id);
      return NextResponse.json({ item: serialize(settings) });
    } catch (error) {
      if (error instanceof PickerError) return jsonError(error.message, error.status);
      console.error("[settings] industry change failed", { userId, error });
      return jsonError("Could not change the industry. Try again.", 500);
    }
  }

  try {
    const settings = await updateAppSettings(userId, {
      scoreThreshold: body?.scoreThreshold,
      cronNotes: body?.cronNotes,
      quietHoursStart: body?.quietHoursStart,
      quietHoursEnd: body?.quietHoursEnd,
    });
    return NextResponse.json({ item: serialize(settings) });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Could not update settings",
      409,
    );
  }
}

function serialize(settings: Awaited<ReturnType<typeof getAppSettings>>) {
  if (!settings) return null;
  const industry =
    "industry" in settings && settings.industry
      ? settings.industry
      : null;
  return {
    id: settings.id,
    industryId: settings.industryId,
    industryName: industry?.name ?? null,
    industrySlug: industry?.slug ?? null,
    scoreThreshold: settings.scoreThreshold,
    cronNotes: settings.cronNotes,
    quietHoursStart: settings.quietHoursStart,
    quietHoursEnd: settings.quietHoursEnd,
    updatedAt: settings.updatedAt,
  };
}

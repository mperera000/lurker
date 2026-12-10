import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api";
import {
  findOrCreateIndustry,
  PickerError,
  topAccountsFor,
} from "@/lib/picker/industries";
import { findUsIndustry } from "@/lib/us-industries";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Public, for the /mock prototype. Uses the saved top list, so Grok is
 * called at most once per industry for everyone (was once per server).
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    industry?: string;
  } | null;
  const name = findUsIndustry(body?.industry ?? "");
  if (!name) {
    return jsonError("Pick an industry from the list.");
  }

  try {
    const industry = await findOrCreateIndustry(name);
    const accounts = await topAccountsFor(industry, null);
    return NextResponse.json({ industry: industry.name, accounts });
  } catch (error) {
    if (error instanceof PickerError) return jsonError(error.message, error.status);
    console.error("Industry suggest failed", { industry: name, error });
    return jsonError(
      "Could not find companies in that industry. Try again or pick another industry.",
      502,
    );
  }
}

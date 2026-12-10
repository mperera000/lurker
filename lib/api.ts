import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

/** The signed-in user's id, or null when nobody is signed in. */
export async function currentUserId(): Promise<string | null> {
  const session = await auth();
  const id = session?.user?.id;
  return typeof id === "string" && id ? id : null;
}

/** For API routes: the user's id, or a 401 response to return. */
export async function requireUser(): Promise<
  { userId: string; denied?: never } | { userId?: never; denied: NextResponse }
> {
  const userId = await currentUserId();
  if (!userId) {
    return {
      denied: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { userId };
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

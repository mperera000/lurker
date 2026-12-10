"use client";

import { useRouter } from "next/navigation";
import { getSession, signIn } from "next-auth/react";
import { useState } from "react";
import { PillButton } from "@/components/be-nosy/pill-button";

/** One click: a guest account that already watches the Voice AI accounts. */
export function TryItButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function start() {
    setBusy(true);
    setFailed(false);
    const result = await signIn("guest", { redirect: false });
    if (result?.ok && !result.error) {
      await getSession(); // refresh the session the nav reads
      router.refresh();
      return;
    }
    setFailed(true);
    setBusy(false);
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <PillButton type="button" onClick={start} disabled={busy}>
        {busy ? "Opening…" : "Try it"}
      </PillButton>
      {failed ? (
        <p role="alert" className="font-be-mono text-sm text-black/70">
          Could not open the demo. Try again, or log in.
        </p>
      ) : null}
    </div>
  );
}

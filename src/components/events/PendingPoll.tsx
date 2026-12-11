"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** While a payment is being confirmed, asks the server every few seconds and reloads once it settles. */
export default function PendingPoll({ refCode, token }: { refCode: string; token: string }) {
  const router = useRouter();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    let tries = 0;
    let stopped = false;
    const tick = async () => {
      if (stopped) return;
      tries++;
      try {
        const res = await fetch(`/api/orders/status?ref=${encodeURIComponent(refCode)}&k=${encodeURIComponent(token)}`, { cache: "no-store" });
        const json = await res.json();
        if (json.status && json.status !== "pending") {
          router.refresh();
          return;
        }
      } catch {}
      if (tries === 20) setSlow(true);
      if (tries < 60) window.setTimeout(tick, tries < 20 ? 3000 : 10000);
    };
    const id = window.setTimeout(tick, 2000);
    return () => {
      stopped = true;
      window.clearTimeout(id);
    };
  }, [refCode, token, router]);

  return (
    <p className="muted" role="status" style={{ marginTop: 16 }}>
      {slow
        ? "This is taking longer than usual. You can leave this page and come back to the same link; the tickets appear here once the payment is confirmed."
        : "This page updates by itself."}
    </p>
  );
}

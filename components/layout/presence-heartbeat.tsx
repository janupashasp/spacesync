"use client";

import { useEffect } from "react";

export function PresenceHeartbeat() {
  useEffect(() => {
    let busy = false;

    const ping = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        await fetch("/api/auth/presence", { method: "POST" });
      } catch {
        // Presence is best-effort; a missed ping must not interrupt the app.
      } finally {
        busy = false;
      }
    };

    void ping();
    const interval = window.setInterval(ping, 30_000);
    document.addEventListener("visibilitychange", ping);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", ping);
    };
  }, []);

  return null;
}

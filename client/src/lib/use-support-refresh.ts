import { useEffect } from "react";

// Recheck a visible inbox after switching back from another tab, and while it stays open.
export function useSupportRefresh(
  refresh: () => Promise<void>,
  enabled: boolean,
  interval: number,
) {
  useEffect(() => {
    if (!enabled) return;
    let pending = false;
    async function check() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        await refresh();
      } finally {
        pending = false;
      }
    }
    void check();
    const timer = window.setInterval(check, interval);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [enabled, refresh, interval]);
}

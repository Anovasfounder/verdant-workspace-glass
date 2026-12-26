"use client";

// Shown only when the root layout itself fails (error.tsx covers everything else). Plain on purpose:
// none of the app's styles or providers may have loaded.
import { useEffect } from "react";
import { reportCrashAction } from "@/app/actions/report-error";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    void reportCrashAction({ name: error.name, message: error.message?.slice(0, 300), path: location.pathname, ...(error.digest ? { digest: error.digest } : {}) }).catch(() => {});
  }, [error]);
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, background: "#f6f8f6", color: "#16211b" }}>
        <div style={{ textAlign: "center", padding: 24, maxWidth: 420 }}>
          <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>Quicklee didn&apos;t load</h1>
          <p style={{ fontSize: 14, color: "#5b6b62", margin: "0 0 20px" }}>Something went wrong on our end. We&apos;ve been told about it.</p>
          <button onClick={() => (reset ? reset() : location.reload())} style={{ padding: "8px 16px", borderRadius: 8, border: 0, background: "#1f7a4d", color: "#fff", fontSize: 14, cursor: "pointer" }}>Try again</button>
        </div>
      </body>
    </html>
  );
}

"use client";

import { useEffect } from "react";

/**
 * Last resort when the root layout itself fails (Next renders this without our layout or CSS),
 * so it is self-contained: inline styles, no app components.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#faf7f2",
          color: "#2b2420",
        }}
      >
        <title>Something went wrong</title>
        <main style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 24, fontWeight: 600, margin: "0 0 8px" }}>Something went wrong</h1>
          <p style={{ margin: "0 0 20px", color: "#6b625b" }}>
            Please try again in a moment. · කරුණාකර නැවත උත්සාහ කරන්න. · மீண்டும் முயற்சிக்கவும்.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              padding: "10px 20px",
              borderRadius: 999,
              border: "none",
              background: "#8a6d3b",
              color: "#fff",
              fontSize: 16,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}

import Link from "next/link";

/**
 * Reached only for paths the locale middleware could not claim, so it cannot use
 * translations — there is no locale to translate into.
 */
export default function RootNotFound() {
  return (
    <html lang="en">
      <body
        style={{
          background: "#06080b",
          color: "#e6edf3",
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <p style={{ fontSize: 22, marginBottom: 12 }}>Nothing here</p>
          <Link href="/en" style={{ color: "#22d3ee", fontSize: 14 }}>
            Go to stepwise →
          </Link>
        </div>
      </body>
    </html>
  );
}

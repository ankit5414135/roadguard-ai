"use client";

// Last-resort error page: used only if the root layout itself crashes.
// It must render its own <html> and <body>, and cannot rely on app styles.
export default function GlobalError({ reset }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, textAlign: "center" }}>
        <main>
          <h1>Something went wrong</h1>
          <p>RoadGuard AI hit an unexpected error.</p>
          <button type="button" onClick={() => reset()} style={{ padding: "8px 16px", marginRight: 8 }}>Try again</button>
          <a href="/">Go to home</a>
        </main>
      </body>
    </html>
  );
}

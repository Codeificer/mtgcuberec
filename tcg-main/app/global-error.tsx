"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <html lang="en"><body><main style={{ maxWidth: 720, margin: "12vh auto", padding: 24, fontFamily: "system-ui, sans-serif" }}><p style={{ color: "#087967", fontWeight: 800, textTransform: "uppercase" }}>TCGRec</p><h1>The site couldn’t load this page.</h1><p>Retry the request. If it continues, return to the homepage or contact support.</p><button type="button" onClick={reset} style={{ padding: "12px 18px", border: 0, borderRadius: 8, background: "#129d88", fontWeight: 800, cursor: "pointer" }}>Try again</button> <a href="/" style={{ marginLeft: 12 }}>Go home</a></main></body></html>;
}

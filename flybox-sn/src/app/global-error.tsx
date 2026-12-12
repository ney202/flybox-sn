"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="fr">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#F5F6F8", color: "#101C2C", margin: 0 }}>
        <div style={{ maxWidth: 480, margin: "15vh auto", padding: 24, textAlign: "center" }}>
          <p style={{ fontWeight: 800, fontSize: 22 }}>FLYBOX SN</p>
          <h1 style={{ fontSize: 20 }}>Une erreur inattendue est survenue</h1>
          <p style={{ color: "#737B87", fontSize: 14 }}>Veuillez réessayer dans quelques instants.</p>
          <button
            onClick={() => reset()}
            style={{ marginTop: 16, background: "#FF7900", color: "#fff", border: 0, borderRadius: 12, padding: "12px 24px", fontWeight: 700, cursor: "pointer" }}
          >
            Réessayer
          </button>
        </div>
      </body>
    </html>
  );
}

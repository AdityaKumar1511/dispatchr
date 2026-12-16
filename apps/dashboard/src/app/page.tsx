export default function HomePage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "2rem",
      }}
    >
      <section
        style={{
          maxWidth: "34rem",
          width: "100%",
          padding: "2rem",
          borderRadius: "0.75rem",
          background: "var(--surface)",
          border: "1px solid var(--border)",
        }}
      >
        <p
          style={{
            fontSize: "0.75rem",
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: "var(--accent)",
            marginBottom: "0.75rem",
          }}
        >
          Dispatchr Control Plane
        </p>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 600, marginBottom: "0.5rem" }}>
          Bring your own SES.
        </h1>
        <p style={{ color: "var(--muted)", lineHeight: 1.6, fontSize: "0.95rem" }}>
          Monorepo scaffold initialized. Dashboard views will be mounted here.
        </p>
      </section>
    </main>
  );
}

import { serve } from "@hono/node-server";
import { createDb, getDatabaseUrl, sql } from "@dispatchr/db";
import { Hono } from "hono";
import PgBoss from "pg-boss";

const app = new Hono();
const { db, pool } = createDb();
const boss = new PgBoss(getDatabaseUrl());

boss.on("error", (error: Error) => {
  console.error("[api] pg-boss error:", error);
});

app.get("/health", async (c) => {
  try {
    await db.execute(sql`SELECT 1`);
    return c.json({ status: "ok", service: "api" });
  } catch (err) {
    console.error("[api] healthcheck failed:", err);
    return c.json({ status: "error", service: "api" }, 503);
  }
});

app.get("/", (c) => {
  return c.json({
    name: "dispatchr",
    version: "0.1.0",
    docs: "/health",
  });
});

const port = Number(process.env.PORT ?? 3001);
const hostname = process.env.HOST ?? "0.0.0.0";

async function start() {
  await boss.start();

  const server = serve(
    {
      fetch: app.fetch,
      port,
      hostname,
    },
    (info) => {
      console.log(
        `[api] Dispatchr API listening on http://${info.address}:${info.port}`,
      );
    },
  );

  const shutdown = async () => {
    console.log("[api] Shutting down...");
    server.close();
    await boss.stop();
    await pool.end();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch((err) => {
  console.error("[api] Failed to start:", err);
  process.exit(1);
});

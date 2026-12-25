import "./load-env.js";
import { serve } from "@hono/node-server";
import { createDb, getDatabaseUrl } from "@dispatchr/db";
import { createEmailProvider } from "@dispatchr/providers";
import PgBoss from "pg-boss";
import { createApp } from "./app.js";
import { SEND_EMAIL_QUEUE } from "./routes/emails.js";

const { db, pool } = createDb();
const boss = new PgBoss(getDatabaseUrl());
const provider = createEmailProvider();

boss.on("error", (error: Error) => {
  console.error("[api] pg-boss error:", error);
});

const app = createApp(db, boss, provider);

const port = Number(process.env.PORT ?? 3001);
const hostname = process.env.HOST ?? "0.0.0.0";

async function start() {
  await boss.start();
  await boss.createQueue(SEND_EMAIL_QUEUE, {
    name: SEND_EMAIL_QUEUE,
    retryLimit: 0,
  });

  const server = serve(
    {
      fetch: app.fetch,
      port,
      hostname,
    },
    (info) => {
      console.log(
        `[api] Dispatchr API listening on http://${info.address}:${info.port} (provider=${provider.name})`,
      );
    },
  );

  const shutdown = async () => {
    console.log("[api] Shutting down...");
    server.close();
    await boss.stop();
    if ("close" in provider && typeof provider.close === "function") {
      provider.close();
    }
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

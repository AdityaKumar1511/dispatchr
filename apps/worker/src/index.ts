import { createDb, getDatabaseUrl } from "@dispatchr/db";
import { createEmailProvider } from "@dispatchr/providers";
import PgBoss from "pg-boss";
import {
  handleSendEmailJob,
  SEND_EMAIL_QUEUE,
  type SendEmailJobData,
} from "./handlers/send-email.js";

const { db, pool } = createDb();
const boss = new PgBoss(getDatabaseUrl());
const provider = createEmailProvider();

boss.on("error", (error: Error) => {
  console.error("[worker] pg-boss error:", error);
});

async function start() {
  await boss.start();
  await boss.createQueue(SEND_EMAIL_QUEUE, {
    name: SEND_EMAIL_QUEUE,
    retryLimit: 0,
  });

  const concurrency = Math.max(
    1,
    Number(process.env.WORKER_CONCURRENCY ?? 10) || 10,
  );

  for (let i = 0; i < concurrency; i++) {
    await boss.work<SendEmailJobData>(
      SEND_EMAIL_QUEUE,
      { batchSize: 1 },
      async (jobs) => {
        for (const job of jobs) {
          await handleSendEmailJob(db, boss, provider, job);
        }
      },
    );
  }

  console.log(
    `[worker] Dispatchr worker started (queue=${SEND_EMAIL_QUEUE}, provider=${provider.name}, concurrency=${concurrency})`,
  );

  const shutdown = async () => {
    console.log("[worker] Shutting down...");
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
  console.error("[worker] Failed to start:", err);
  process.exit(1);
});

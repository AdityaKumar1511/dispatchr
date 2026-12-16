import { createDb, getDatabaseUrl } from "@dispatchr/db";
import PgBoss from "pg-boss";

export const SEND_EMAIL_QUEUE = "send-email";

const { pool } = createDb();
const boss = new PgBoss(getDatabaseUrl());

boss.on("error", (error: Error) => {
  console.error("[worker] pg-boss error:", error);
});

async function start() {
  await boss.start();
  await boss.createQueue(SEND_EMAIL_QUEUE);

  const concurrency = Math.max(
    1,
    Number(process.env.WORKER_CONCURRENCY ?? 10) || 10,
  );

  for (let i = 0; i < concurrency; i++) {
    await boss.work<{ emailId: string }>(
      SEND_EMAIL_QUEUE,
      { batchSize: 1 },
      async (jobs) => {
        for (const job of jobs) {
          console.log(
            `[worker] Received job ${job.id} for email ${job.data.emailId}`,
          );
        }
      },
    );
  }

  console.log(
    `[worker] Dispatchr worker started (queue=${SEND_EMAIL_QUEUE}, concurrency=${concurrency})`,
  );

  const shutdown = async () => {
    console.log("[worker] Shutting down...");
    await boss.stop();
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

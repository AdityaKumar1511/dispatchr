import { getDatabaseUrl } from "@dispatchr/db";
import { WEBHOOK_DELIVERY_QUEUE } from "@dispatchr/webhooks";
import PgBoss from "pg-boss";

let boss: PgBoss | undefined;
let startPromise: Promise<PgBoss> | undefined;

export async function getBoss(): Promise<PgBoss> {
  if (!startPromise) {
    boss = new PgBoss(getDatabaseUrl());
    boss.on("error", (error: Error) => {
      console.error("[dashboard] pg-boss error:", error);
    });
    startPromise = boss.start().then(async () => {
      if (!boss) {
        throw new Error("Failed to initialize pg-boss.");
      }
      await boss.createQueue(WEBHOOK_DELIVERY_QUEUE, {
        name: WEBHOOK_DELIVERY_QUEUE,
        retryLimit: 0,
      });
      return boss;
    });
  }

  return startPromise;
}

import { createDb, type Database } from "@dispatchr/db";

const globalForDb = globalThis as unknown as {
  __dispatchrDb?: Database;
};

export function getDb(): Database {
  if (!globalForDb.__dispatchrDb) {
    const { db } = createDb();
    globalForDb.__dispatchrDb = db;
  }
  return globalForDb.__dispatchrDb;
}

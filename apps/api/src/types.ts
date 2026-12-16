import type { ApiKey, Database, Team } from "@dispatchr/db";
import type PgBoss from "pg-boss";

export interface AppVariables {
  team: Team;
  apiKey: ApiKey;
}

export interface AppDeps {
  db: Database;
  boss: PgBoss;
}

export interface AppEnv {
  Variables: AppVariables;
}

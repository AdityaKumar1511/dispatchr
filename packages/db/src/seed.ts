import "./load-env.js";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { createDb } from "./client.js";
import { apiKeys, teams } from "./schema.js";

const BASE62_ALPHABET =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

function encodeBase62(bytes: Buffer): string {
  let num = BigInt(`0x${bytes.toString("hex")}`);
  if (num === 0n) {
    return "0".repeat(43);
  }
  let out = "";
  while (num > 0n) {
    out = BASE62_ALPHABET[Number(num % 62n)] + out;
    num /= 62n;
  }
  return out.padStart(43, "0");
}

function generateApiKey(): {
  plaintext: string;
  keyHash: string;
  prefix: string;
} {
  const random = encodeBase62(crypto.randomBytes(32));
  const plaintext = `re_${random}`;
  const keyHash = crypto.createHash("sha256").update(plaintext).digest("hex");
  const prefix = plaintext.slice(0, 8);
  return { plaintext, keyHash, prefix };
}

async function main() {
  const { db, pool } = createDb();

  try {
    const existingTeam = await db
      .select()
      .from(teams)
      .where(eq(teams.slug, "default"))
      .limit(1);

    let team = existingTeam[0];

    if (!team) {
      const [createdTeam] = await db
        .insert(teams)
        .values({
          name: "Default Team",
          slug: "default",
        })
        .returning();

      if (!createdTeam) {
        throw new Error("Failed to create default team.");
      }

      team = createdTeam;
      console.log(`Created team "${team.name}" (${team.id}).`);
    } else {
      console.log(`Using existing team "${team.name}" (${team.id}).`);
    }

    const existingKeys = await db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.teamId, team.id))
      .limit(1);

    if (existingKeys.length > 0 && !process.argv.includes("--force")) {
      console.log(
        "An API key already exists for the default team. Pass --force to generate an additional key.",
      );
      return;
    }

    const { plaintext, keyHash, prefix } = generateApiKey();

    const [createdKey] = await db
      .insert(apiKeys)
      .values({
        teamId: team.id,
        name: "Default Seed Key",
        keyHash,
        prefix,
        permission: "full",
      })
      .returning();

    if (!createdKey) {
      throw new Error("Failed to create API key.");
    }

    console.log("");
    console.log("Seeded API key (save this now — it will NOT be shown again):");
    console.log(`  Team ID:    ${team.id}`);
    console.log(`  Key ID:     ${createdKey.id}`);
    console.log(`  Prefix:     ${createdKey.prefix}`);
    console.log(`  Permission: ${createdKey.permission}`);
    console.log(`  API Key:    ${plaintext}`);
    console.log("");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

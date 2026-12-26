import { spawn, spawnSync } from "node:child_process";

if (process.env.RUN_MIGRATIONS !== "false") {
  console.log("[combined] Running database migrations...");
  const result = spawnSync(process.execPath, ["packages/db/dist/migrate.js"], {
    stdio: "inherit",
    env: process.env,
  });
  if (result.status !== 0) {
    console.error(`[combined] Migration failed with exit code ${result.status ?? 1}.`);
    process.exit(result.status ?? 1);
  }
}

const children = [
  { name: "api", proc: spawn(process.execPath, ["apps/api/dist/index.js"], { stdio: "inherit" }) },
  { name: "worker", proc: spawn(process.execPath, ["apps/worker/dist/index.js"], { stdio: "inherit" }) },
];

let shuttingDown = false;

function shutdown(signal, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[combined] Received ${signal}; stopping api and worker...`);

  for (const { proc } of children) {
    if (!proc.killed && proc.exitCode === null) {
      proc.kill("SIGTERM");
    }
  }

  setTimeout(() => process.exit(exitCode), 5000).unref();
}

for (const { name, proc } of children) {
  proc.on("exit", (code, signal) => {
    if (shuttingDown) {
      const allStopped = children.every((c) => c.proc.exitCode !== null || c.proc.signalCode !== null);
      if (allStopped) process.exit(code ?? 0);
      return;
    }
    console.error(`[combined] ${name} exited unexpectedly (code=${code}, signal=${signal}).`);
    shutdown(`${name}-exit`, code && code !== 0 ? code : 1);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

import { createApp } from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { env } from "./config/env.js";
import { startEventCleanupScheduler } from "./jobs/event-cleanup.job.js";
import { ensureAdminAccountFromEnv } from "./services/admin-bootstrap.service.js";

async function start() {
  await connectDB();

  const adminBootstrap = await ensureAdminAccountFromEnv();
  if (adminBootstrap.status !== "skipped") {
    console.log(`Admin account ready from ADMIN_EMAIL (${adminBootstrap.status}).`);
  }

  const stopEventCleanup = startEventCleanupScheduler({ logger: console });

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`Khelo League API listening on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    stopEventCleanup();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});

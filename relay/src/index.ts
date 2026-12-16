import { loadConfig } from "./config.js";
import { buildApp } from "./server.js";
import { Store } from "./store.js";

const config = loadConfig();
const store = new Store(config.dbPath);
const { fastify } = await buildApp(config, store, { logger: true });

const shutdown = async (signal: string) => {
  fastify.log.info({ signal }, "shutting down");
  await fastify.close();
  store.close();
  process.exit(0);
};
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

await fastify.listen({ host: config.host, port: config.port });

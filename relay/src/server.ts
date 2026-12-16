import websocket from "@fastify/websocket";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { ClientFiles, clientCsp } from "./client.js";
import { defaultContentCsp, type Config } from "./config.js";
import { bearerToken, DisplayHub } from "./hub.js";
import { createMcpServer } from "./mcp.js";
import { RelayService } from "./service.js";
import type { Store, TokenPrincipal } from "./store.js";
import { CONTENT_ID_PATTERN } from "./tokens.js";
import { VERSION } from "./version.js";

export interface App {
  fastify: FastifyInstance;
  hub: DisplayHub;
  service: RelayService;
}

const API_CSP = "default-src 'none'; frame-ancestors 'none'";

export async function buildApp(config: Config, store: Store, opts: { logger?: boolean } = {}): Promise<App> {
  const fastify = Fastify({
    logger: opts.logger ?? false,
    bodyLimit: config.maxHtmlBytes + 1_000_000,
    trustProxy: "127.0.0.1",
  });
  const client = new ClientFiles(config.clientDir);
  const hub = new DisplayHub(store, config, fastify.log, client.build);
  const service = new RelayService(store, hub, config);

  fastify.addHook("onSend", async (_request, reply) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("Referrer-Policy", "no-referrer");
    if (!reply.hasHeader("Content-Security-Policy")) reply.header("Content-Security-Policy", API_CSP);
  });
  fastify.addHook("onClose", async () => hub.close());

  await fastify.register(websocket, { options: { maxPayload: 64 * 1024 } });

  fastify.get("/health", async () => ({ status: "ok", version: VERSION }));

  // --- MCP (stateless Streamable HTTP) ---

  const authenticateCaller = (request: FastifyRequest, reply: FastifyReply): TokenPrincipal | null => {
    const token = bearerToken(request.headers);
    const principal = token ? store.resolveToken(token) : null;
    if (!principal || (principal.kind !== "caller" && principal.kind !== "verifier")) {
      reply
        .code(401)
        .header("WWW-Authenticate", 'Bearer realm="ki-display"')
        .send({ error: "unauthorized" });
      return null;
    }
    return principal;
  };

  fastify.post("/mcp", async (request, reply) => {
    const principal = authenticateCaller(request, reply);
    if (!principal) return reply;
    const server = createMcpServer(service, principal);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    reply.raw.on("close", () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    reply.hijack();
    reply.raw.setHeader("X-Content-Type-Options", "nosniff");
    reply.raw.setHeader("Cache-Control", "no-store");
    await transport.handleRequest(request.raw, reply.raw, request.body);
    return reply;
  });

  const methodNotAllowed = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!authenticateCaller(request, reply)) return reply;
    return reply.code(405).header("Allow", "POST").send({ error: "method not allowed (stateless server)" });
  };
  fastify.get("/mcp", methodNotAllowed);
  fastify.delete("/mcp", methodNotAllowed);

  // --- Display WebSocket ---

  fastify.get("/ws", { websocket: true }, (socket, request) => hub.attach(socket, request.headers));

  // --- Display client ---

  fastify.get("/display", async (_request, reply) => reply.redirect("/display/", 301));
  fastify.get<{ Params: { file?: string } }>("/display/:file", async (request, reply) => {
    const file = client.get(request.params.file || "index.html");
    if (!file) return reply.code(404).send({ error: "not found" });
    return reply
      .header("Content-Type", file.contentType)
      .header("Content-Security-Policy", clientCsp(config.publicBaseUrl))
      // Always revalidate; offline use is handled by the service worker.
      .header("Cache-Control", "no-cache")
      .send(file.body);
  });

  // --- Content ---

  fastify.get<{ Params: { id: string } }>("/c/:id", async (request, reply) => {
    const { id } = request.params;
    const content = CONTENT_ID_PATTERN.test(id) ? store.getContent(id) : null;
    if (!content || content.kind !== "html" || content.html === null) {
      return reply.code(404).send({ error: "not found" });
    }
    return reply
      .header("Content-Type", "text/html; charset=utf-8")
      .header("Content-Security-Policy", config.contentCsp || defaultContentCsp(config.publicBaseUrl))
      .header("Cache-Control", "public, max-age=86400, immutable")
      .send(content.html);
  });

  return { fastify, hub, service };
}

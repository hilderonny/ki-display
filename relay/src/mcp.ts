import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { AccessError, InputError, type RelayService } from "./service.js";
import type { TokenPrincipal } from "./store.js";
import { VERSION } from "./version.js";

const INSTRUCTIONS = `KI-Display shows content on screens in the user's home.
Workflow:
1. Call list_displays to get the available displays and their profiles.
2. Design the content for the target display's profile: resolution (widthPx x heightPx, fill the screen, no scrolling unless unavoidable),
   viewing distance (larger distance => larger fonts; roughly 1 cm text height per 3 m distance as a minimum), input (none => no interactive controls).
3. Call show_html with a complete, self-contained HTML document, or show_url for an existing web page.
Content rules:
- Visible text in German unless the user asks otherwise.
- Resources inline or from https CDNs; no relative URLs.
- Content runs in a sandbox with an opaque origin: no cookies, localStorage, sessionStorage, forms, popups or top-level navigation.
- The tool result tells whether the display confirmed the content ("shown"); report failures to the user.`;

function text(result: unknown, isError = false): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], isError };
}

async function guarded(fn: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof AccessError || err instanceof InputError) return text({ error: err.message }, true);
    throw err;
  }
}

const displayParam = z.string().describe("Display name as returned by list_displays, e.g. 'kueche'");

/** Creates an MCP server bound to one authenticated principal (stateless: one instance per request). */
export function createMcpServer(service: RelayService, principal: TokenPrincipal): McpServer {
  const server = new McpServer({ name: "ki-display", version: VERSION }, { instructions: INSTRUCTIONS });

  server.registerTool(
    "list_displays",
    {
      title: "List displays",
      description: "Lists the available displays with profile (resolution, viewing distance, input), online status and current content.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => guarded(async () => text({ displays: service.listDisplays(principal) })),
  );

  server.registerTool(
    "show_html",
    {
      title: "Show HTML",
      description:
        "Stores a complete HTML document and shows it on a display. Waits for the display's confirmation. " +
        "Status 'shown' = confirmed; 'offline' = stored and shown when the display reconnects; 'timeout'/'error' = not confirmed.",
      inputSchema: {
        display: displayParam,
        html: z.string().min(1).describe("Complete HTML document (<!DOCTYPE html> ...), designed for the display profile"),
        title: z.string().max(200).optional().describe("Short title for the history"),
      },
    },
    async ({ display, html, title }) =>
      guarded(async () => {
        const result = await service.showHtml(principal, display, html, title);
        return text(result, result.status !== "shown");
      }),
  );

  server.registerTool(
    "show_url",
    {
      title: "Show URL",
      description:
        "Shows an existing web page (http/https) on a display. Note: many sites forbid embedding (X-Frame-Options/CSP) and then stay blank; prefer show_html for own content.",
      inputSchema: { display: displayParam, url: z.string().describe("Absolute http(s) URL") },
    },
    async ({ display, url }) =>
      guarded(async () => {
        const result = await service.showUrl(principal, display, url);
        return text(result, result.status !== "shown");
      }),
  );

  server.registerTool(
    "power",
    {
      title: "Screen power",
      description: "Switches the display's screen on or off via HDMI-CEC.",
      inputSchema: { display: displayParam, state: z.enum(["on", "off"]) },
    },
    async ({ display, state }) =>
      guarded(async () => {
        const result = await service.power(principal, display, state);
        return text(result, result.status !== "done");
      }),
  );

  return server;
}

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
3. Before any work that takes more than a few seconds (research, data gathering, writing longer HTML), FIRST call show_status
   with a short German description and expectedSeconds, so the display shows a waiting screen. For multi-step work call it again
   per step (step/totalSteps). If you cannot finish, call show_status with state "error" and a German explanation.
4. Call show_html with a complete, self-contained HTML document, or show_url for an existing web page (replaces the waiting screen).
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
      description:
        "Lists the available displays with profile (resolution, viewing distance, input), online status and current content. " +
        "Afterwards call show_status on the target display before doing any research or writing content.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () =>
      guarded(async () =>
        text({
          displays: service.listDisplays(principal),
          // Tool results are followed more reliably than server instructions.
          nextStep:
            "Before you research, fetch data or write the HTML, call show_status NOW on the target display " +
            "(short German text, expectedSeconds) so the user sees a waiting screen. Then do the work and call show_html.",
        }),
      ),
  );

  server.registerTool(
    "show_html",
    {
      title: "Show HTML",
      description:
        "Stores a complete HTML document and shows it on a display. Waits for the display's confirmation. " +
        "Call show_status first when preparing the content takes more than a few seconds. " +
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
    "show_status",
    {
      title: "Show waiting/error screen",
      description:
        "Replaces the display content with a full-screen waiting screen (state 'working': spinner, text, optional step progress, elapsed time) " +
        "or an error screen (state 'error'). Call it BEFORE starting longer work for a display, update it per step, and use state 'error' " +
        "if the task fails. The next show_html/show_url replaces it. Without new status or content within 2x expectedSeconds " +
        "(min 3, max 15 minutes) the display shows 'Keine Rückmeldung von Claude'. Text in German.",
      inputSchema: {
        display: displayParam,
        text: z.string().min(1).max(300).describe("Short German description, e.g. 'Erstelle Übersicht der Repositories …'"),
        state: z.enum(["working", "error"]).default("working"),
        step: z.number().int().min(1).max(100).optional().describe("Current step (1-based)"),
        totalSteps: z.number().int().min(1).max(100).optional(),
        expectedSeconds: z.number().int().min(5).max(3600).optional().describe("Estimated time until the content is shown (default 60)"),
      },
    },
    async ({ display, text: message, state, step, totalSteps, expectedSeconds }) =>
      guarded(async () => {
        const result = await service.showStatus(principal, display, { state, text: message, step, totalSteps, expectedSeconds });
        return text(result, result.delivery !== "shown" && result.delivery !== "offline");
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

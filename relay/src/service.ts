import type { Config } from "./config.js";
import type { DeliveryResult, DisplayHub } from "./hub.js";
import type { DeviceInfo, PowerState } from "./protocol.js";
import type { ContentRecord, ContentStatus, DisplayRecord, Store, TokenPrincipal } from "./store.js";
import { generateContentId } from "./tokens.js";

export class AccessError extends Error {}
export class InputError extends Error {}

export interface ShowResult {
  contentId: string;
  display: string;
  url: string;
  status: ContentStatus;
  detail?: string;
}

export interface PowerResult {
  display: string;
  state: PowerState;
  status: "done" | "error" | "timeout" | "offline";
  detail?: string;
}

export interface DisplayInfo {
  name: string;
  label: string;
  profile: DisplayRecord["profile"];
  online: boolean;
  /** Actual device properties while online (viewport in CSS pixels). */
  device: DeviceInfo | null;
  current: { contentId: string; kind: string; title: string | null; status: ContentStatus; createdAt: string } | null;
}

function statusOf(result: DeliveryResult): { status: Exclude<ContentStatus, "pending">; detail?: string } {
  switch (result.outcome) {
    case "acked":
      return result.ok ? { status: "shown", detail: result.detail } : { status: "error", detail: result.detail };
    case "timeout":
      return { status: "timeout" };
    case "offline":
    case "disconnected":
      return { status: "offline" };
  }
}

/** Application logic shared by MCP tools and the display hub. */
export class RelayService {
  constructor(
    private readonly store: Store,
    private readonly hub: DisplayHub,
    private readonly config: Config,
  ) {
    hub.onConnect = (display) => void this.restore(display);
  }

  contentUrl(id: string): string {
    return `${this.config.publicBaseUrl}/c/${id}`;
  }

  /** Displays the principal may use: callers see real displays, verifiers only their probe display. */
  visibleDisplays(principal: TokenPrincipal): DisplayRecord[] {
    return this.store.listDisplays().filter((d) => this.mayUse(principal, d));
  }

  private mayUse(principal: TokenPrincipal, display: DisplayRecord): boolean {
    if (principal.kind === "caller") return !display.probe;
    if (principal.kind === "verifier") return display.name === principal.display;
    return false;
  }

  private requireDisplay(principal: TokenPrincipal, name: string): DisplayRecord {
    const display = this.store.getDisplay(name);
    if (!display || !this.mayUse(principal, display)) throw new AccessError(`Unknown display: ${name}`);
    return display;
  }

  listDisplays(principal: TokenPrincipal): DisplayInfo[] {
    return this.visibleDisplays(principal).map((d) => {
      const latest = this.store.latestContent(d.name);
      return {
        name: d.name,
        label: d.label,
        profile: d.profile,
        online: this.hub.isOnline(d.name),
        device: this.hub.device(d.name),
        current: latest
          ? {
              contentId: latest.id,
              kind: latest.kind,
              title: latest.title,
              status: latest.status,
              createdAt: new Date(latest.createdAt).toISOString(),
            }
          : null,
      };
    });
  }

  async showHtml(principal: TokenPrincipal, display: string, html: string, title?: string): Promise<ShowResult> {
    this.requireDisplay(principal, display);
    if (Buffer.byteLength(html, "utf8") > this.config.maxHtmlBytes) {
      throw new InputError(`HTML exceeds ${this.config.maxHtmlBytes} bytes`);
    }
    const id = generateContentId();
    this.store.addContent({ id, display, kind: "html", title: title ?? null, html }, this.config.historyLimit);
    return this.deliver(this.store.getContent(id)!);
  }

  async showUrl(principal: TokenPrincipal, display: string, url: string): Promise<ShowResult> {
    this.requireDisplay(principal, display);
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new InputError("Invalid URL");
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new InputError("Only http(s) URLs are allowed");
    const id = generateContentId();
    this.store.addContent({ id, display, kind: "url", url: parsed.href }, this.config.historyLimit);
    return this.deliver(this.store.getContent(id)!);
  }

  async power(principal: TokenPrincipal, display: string, state: PowerState): Promise<PowerResult> {
    this.requireDisplay(principal, display);
    const result = await this.hub.send(display, { type: "power", state });
    const s = statusOf(result);
    return { display, state, status: s.status === "shown" ? "done" : s.status, detail: s.detail };
  }

  /** URL the display should load for a content item. */
  displayUrl(content: ContentRecord): string {
    return content.kind === "url" ? content.url! : this.contentUrl(content.id);
  }

  private async deliver(content: ContentRecord): Promise<ShowResult> {
    const result = await this.hub.send(content.display, {
      type: "show",
      contentId: content.id,
      url: this.displayUrl(content),
      title: content.title ?? undefined,
    });
    const s = statusOf(result);
    this.store.setContentStatus(content.id, s.status, s.detail);
    return { contentId: content.id, display: content.display, url: this.displayUrl(content), ...s };
  }

  /** Re-sends the latest content after a display (re)connected. */
  private async restore(display: string): Promise<void> {
    const latest = this.store.latestContent(display);
    if (latest) await this.deliver(latest);
  }
}

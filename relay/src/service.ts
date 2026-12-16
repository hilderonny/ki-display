import type { Config } from "./config.js";
import type { DeliveryResult, DisplayHub } from "./hub.js";
import type { DeviceInfo, PowerState, StatusState } from "./protocol.js";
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

export interface StatusInput {
  state: StatusState;
  text: string;
  step?: number;
  totalSteps?: number;
  /** Claude's estimate; the "no response" timeout is 2x this value, clamped to the configured bounds. */
  expectedSeconds?: number;
}

export interface StatusResult {
  display: string;
  state: StatusState;
  delivery: "shown" | "error" | "timeout" | "offline";
  /** When the display switches to "no response from Claude" unless new content or status arrives. */
  timeoutAt?: string;
}

interface ActiveStatus {
  state: StatusState;
  text: string;
  step?: number;
  totalSteps?: number;
  startedAt: number;
  deadline: number | null;
  timer?: NodeJS.Timeout;
}

export interface DisplayInfo {
  name: string;
  label: string;
  profile: DisplayRecord["profile"];
  online: boolean;
  /** Actual device properties while online (viewport in CSS pixels). */
  device: DeviceInfo | null;
  /** Active waiting/error screen (replaces the content until the next show). */
  status: { state: StatusState; text: string; step?: number; totalSteps?: number; since: string } | null;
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

export function noResponseText(elapsedMs: number): string {
  const minutes = Math.max(1, Math.round(elapsedMs / 60000));
  return (
    `Keine Rückmeldung von Claude seit ${minutes} ${minutes === 1 ? "Minute" : "Minuten"}. ` +
    "Mögliche Ursachen: Fehler in der Claude-Sitzung, Nutzungslimit erreicht, Kontextfenster voll oder Anfrage abgebrochen. " +
    "Bitte in Claude nachsehen."
  );
}

/** Application logic shared by MCP tools and the display hub. */
export class RelayService {
  private readonly statuses = new Map<string, ActiveStatus>();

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
        status: this.statusInfo(d.name),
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
      this.setError(display, `Der Inhalt wurde vom Relay abgelehnt: zu groß (über ${Math.round(this.config.maxHtmlBytes / 1000)} kB).`);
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
    this.clearStatus(content.display);
    const result = await this.hub.send(content.display, {
      type: "show",
      contentId: content.id,
      url: this.displayUrl(content),
      title: content.title ?? undefined,
    });
    const s = statusOf(result);
    this.store.setContentStatus(content.id, s.status, s.detail);
    // The display shows its own error screen; remember it for reconnects.
    if (s.status === "error") this.setError(content.display, `Anzeige fehlgeschlagen: ${s.detail ?? "unbekannter Fehler"}`, false);
    return { contentId: content.id, display: content.display, url: this.displayUrl(content), ...s };
  }

  /** Re-sends the active status or else the latest content after a display (re)connected. */
  private async restore(display: string): Promise<void> {
    const status = this.statuses.get(display);
    if (status) {
      await this.pushStatus(display, status);
      return;
    }
    const latest = this.store.latestContent(display);
    if (latest) await this.deliver(latest);
  }

  // --- waiting / error screen ---

  async showStatus(principal: TokenPrincipal, display: string, input: StatusInput): Promise<StatusResult> {
    this.requireDisplay(principal, display);
    const previous = this.statuses.get(display);
    clearTimeout(previous?.timer);
    const now = Date.now();
    const status: ActiveStatus = {
      state: input.state,
      text: input.text,
      step: input.step,
      totalSteps: input.totalSteps,
      startedAt: previous?.state === "working" && input.state === "working" ? previous.startedAt : now,
      deadline: null,
    };
    if (input.state === "working") {
      const expectedMs = (input.expectedSeconds ?? 60) * 1000;
      const timeout = Math.min(this.config.statusTimeoutMaxMs, Math.max(this.config.statusTimeoutMinMs, 2 * expectedMs));
      status.deadline = now + timeout;
      status.timer = setTimeout(() => this.expire(display, status), timeout);
      status.timer.unref();
    }
    this.statuses.set(display, status);
    const result = await this.pushStatus(display, status);
    const s = statusOf(result);
    return {
      display,
      state: input.state,
      delivery: s.status,
      timeoutAt: status.deadline ? new Date(status.deadline).toISOString() : undefined,
    };
  }

  private statusInfo(display: string): DisplayInfo["status"] {
    const s = this.statuses.get(display);
    if (!s) return null;
    return { state: s.state, text: s.text, step: s.step, totalSteps: s.totalSteps, since: new Date(s.startedAt).toISOString() };
  }

  private expire(display: string, status: ActiveStatus): void {
    if (this.statuses.get(display) !== status) return;
    this.setError(display, noResponseText(Date.now() - status.startedAt));
  }

  /** Replaces the active status with an error screen. */
  private setError(display: string, text: string, push = true): void {
    clearTimeout(this.statuses.get(display)?.timer);
    const status: ActiveStatus = { state: "error", text, startedAt: Date.now(), deadline: null };
    this.statuses.set(display, status);
    if (push) void this.pushStatus(display, status);
  }

  private clearStatus(display: string): void {
    clearTimeout(this.statuses.get(display)?.timer);
    this.statuses.delete(display);
  }

  private pushStatus(display: string, status: ActiveStatus): Promise<DeliveryResult> {
    return this.hub.send(display, {
      type: "status",
      state: status.state,
      text: status.text,
      step: status.step,
      totalSteps: status.totalSteps,
      elapsedMs: Date.now() - status.startedAt,
    });
  }
}
